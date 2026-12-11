/* udp_shim.c — LD_PRELOAD shim untuk spike suara CRM Studio (Fase 0).
 *
 * MASALAH (terbukti 7 Des 2026, VM ini):
 *   - sendto()/sendmsg() UDP dengan alamat tujuan eksplisit -> EPERM
 *     ("Operation not permitted"), untuk SEMUA host/port.
 *   - send() pada socket UDP yang SUDAH connect() -> OK.
 *   - connect() kedua pada socket UDP yang sama (bahkan ke peer yang sama,
 *     bahkan disconnect AF_UNSPEC) -> EPERM. Jadi tiap socket UDP hanya
 *     boleh connect() SEKALI, ke SATU peer.
 *   Akibat: baresip (bot Pipecat) gagal REGISTER; Asterisk gagal mengirim
 *   OPTIONS ("Error 120001 'Operation not permitted' sending OPTIONS").
 *
 * CARA KERJA SHIM (hanya jalur kirim; jalur terima TIDAK disentuh):
 *   - sendto/sendmsg/sendmmsg pada socket UDP dengan alamat tujuan:
 *     cari/buat socket "klon" untuk pasangan (fd, tujuan), connect() klon
 *     itu SEKALI ke tujuan, lalu kirim lewat send() pada klon.
 *   - Balasan TIDAK lewat klon: peer membalas ke alamat di Via/Contact
 *     (SIP) atau SDP (RTP) — yaitu port socket ASLI — dan socket asli
 *     bisa bind + recv seperti biasa. Jadi tidak perlu intercept recv,
 *     poll, atau epoll.
 *   - SATU pengecualian: parameter Via ";rport" (RFC 3581). Bila request
 *     SIP membawa ";rport", peer membalas ke PORT SUMBER datagram (port
 *     klon yang ephemeral), bukan ke port Via — balasan itu hilang.
 *     Maka shim MENGHAPUS token ";rport" (dan "=angka" sesudahnya) dari
 *     BAGIAN HEADER pesan SIP keluar, sehingga peer membalas ke alamat Via
 *     (port socket asli). Content-Length tidak terganggu (hanya body yang
 *     dihitung; header berbasis baris). Penghapusan dinonaktifkan bila
 *     payload bukan SIP.
 *
 * BATAS (jujur): shim ini HANYA untuk spike di VM ini. Ini bukan bagian
 * produk dan tidak boleh dipakai di produksi. Bila REGISTER/INVITE tetap
 * gagal sesudah shim, itu dicatat sebagai batas dan spike lanjut dengan
 * pembuktian parsial (sinyal TCP + loop audio lokal).
 *
 * Pakai:
 *   gcc -shared -fPIC -O2 -o udp_shim.so udp_shim.c -ldl
 *   LD_PRELOAD=/path/udp_shim.so <program>
 */
#define _GNU_SOURCE
#include <arpa/inet.h>
#include <dlfcn.h>
#include <errno.h>
#include <netinet/in.h>
#include <stdarg.h>
#include <stdbool.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/socket.h>
#include <sys/types.h>
#include <unistd.h>
#include <pthread.h>

typedef ssize_t (*sendto_fn)(int, const void *, size_t, int,
                             const struct sockaddr *, socklen_t);
typedef ssize_t (*sendmsg_fn)(int, const struct msghdr *, int);
typedef int (*sendmmsg_fn)(int, struct mmsghdr *, unsigned int, int);
typedef int (*close_fn)(int);

static sendto_fn real_sendto;
static sendmsg_fn real_sendmsg;
static sendmmsg_fn real_sendmmsg;
static close_fn real_close;

/* Jejak pemuatan (bukti shim aktif di proses itu; berkas di /tmp, spike saja). */
__attribute__((constructor)) static void shim_mulai(void) {
    FILE *f = fopen("/tmp/udp_shim.log", "a");
    if (f) {
        fprintf(f, "udp_shim dimuat pid=%d\n", (int)getpid());
        fclose(f);
    }
}

/* Jejak connect()/klon (diagnostik spike saja): ke mana tiap socket asli
 * di-connect, dan kapan jatuh ke klon. Dibatasi: hanya 200 baris pertama
 * per proses agar berkas tidak membengkak selama panggilan RTP. */
static int jejak_n = 0;
static void jejak_connect(int fd, const struct sockaddr *tujuan, socklen_t panjang,
                          const char *hasil) {
    if (jejak_n >= 200) return;
    jejak_n++;
    char ip[64] = "?";
    int port = 0;
    if (tujuan->sa_family == AF_INET && panjang >= (socklen_t)sizeof(struct sockaddr_in)) {
        const struct sockaddr_in *a = (const struct sockaddr_in *)tujuan;
        inet_ntop(AF_INET, &a->sin_addr, ip, sizeof(ip));
        port = ntohs(a->sin_port);
    }
    struct sockaddr_in lokal;
    socklen_t llen = sizeof(lokal);
    char lip[64] = "?";
    int lport = 0;
    if (getsockname(fd, (struct sockaddr *)&lokal, &llen) == 0) {
        inet_ntop(AF_INET, &lokal.sin_addr, lip, sizeof(lip));
        lport = ntohs(lokal.sin_port);
    }
    FILE *f = fopen("/tmp/udp_shim_trace.log", "a");
    if (f) {
        fprintf(f, "pid=%d fd=%d %s:%d -> %s:%d %s\n",
                (int)getpid(), fd, lip, lport, ip, port, hasil);
        fclose(f);
    }
}

static void resolve(void) {
    if (!real_sendto) {
        real_sendto = (sendto_fn)dlsym(RTLD_NEXT, "sendto");
        real_sendmsg = (sendmsg_fn)dlsym(RTLD_NEXT, "sendmsg");
        real_sendmmsg = (sendmmsg_fn)dlsym(RTLD_NEXT, "sendmmsg");
        real_close = (close_fn)dlsym(RTLD_NEXT, "close");
    }
}

/* --- tabel klon: satu socket ter-connect per (fd, tujuan) --- */
#define MAX_KLON 512
struct entri_klon {
    int fd_asli;
    struct sockaddr_storage tujuan;
    socklen_t panjang_tujuan;
    int fd_klon;
    int dipakai;
};
static struct entri_klon klon[MAX_KLON];
static pthread_mutex_t kunci_klon = PTHREAD_MUTEX_INITIALIZER;

/* Bandingkan dua alamat socket sebagai "tujuan yang sama".
 * Normalisasi dulu ke (IPv4, port): socket Asterisk adalah dual-stack
 * IPv6 sehingga getpeername mengembalikan ::ffff:127.0.0.1 (sockaddr_in6,
 * 28 byte) sementara sendto memakai sockaddr_in (16 byte) — perbandingan
 * mentah selalu "beda" dan semua kiriman RTP jatuh ke klon (port sumber
 * ephemeral), yang lalu dibuang kernel di sisi penerima karena socket RTP
 * penerima ter-connect ke port SDP (temuan 7 Des 2026 ~18:42 WIB: hanya
 * 1 frame audio masuk yang lolos). */
static int alamat_ke_v4(const struct sockaddr *s, socklen_t n,
                        uint32_t *ip, uint16_t *port) {
    if (s->sa_family == AF_INET && n >= (socklen_t)sizeof(struct sockaddr_in)) {
        const struct sockaddr_in *a = (const struct sockaddr_in *)s;
        *ip = a->sin_addr.s_addr;
        *port = a->sin_port;
        return 1;
    }
    if (s->sa_family == AF_INET6 && n >= (socklen_t)sizeof(struct sockaddr_in6)) {
        const struct sockaddr_in6 *a = (const struct sockaddr_in6 *)s;
        static const unsigned char pfx[12] = {
            0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0xff, 0xff };
        if (memcmp(a->sin6_addr.s6_addr, pfx, 12) == 0) {
            memcpy(ip, a->sin6_addr.s6_addr + 12, 4);
            *port = a->sin6_port;
            return 1;
        }
    }
    return 0;
}

static int sama_tujuan(const struct sockaddr_storage *a, socklen_t la,
                       const struct sockaddr *b, socklen_t lb) {
    uint32_t ip_a, ip_b;
    uint16_t port_a, port_b;
    if (alamat_ke_v4((const struct sockaddr *)a, la, &ip_a, &port_a) &&
        alamat_ke_v4(b, lb, &ip_b, &port_b))
        return ip_a == ip_b && port_a == port_b;
    if (la != lb) return 0;
    return memcmp(a, b, la) == 0;
}

static int socket_adalah_udp(int fd) {
    int tipe = 0;
    socklen_t n = sizeof(tipe);
    if (getsockopt(fd, SOL_SOCKET, SO_TYPE, &tipe, &n) != 0) return 0;
    return tipe == SOCK_DGRAM;
}

/* Kembalikan fd klon yang ter-connect ke tujuan, atau -1 bila gagal. */
static int ambil_klon_terkunci(int fd, const struct sockaddr *tujuan, socklen_t panjang);

static int ambil_klon(int fd, const struct sockaddr *tujuan, socklen_t panjang) {
    pthread_mutex_lock(&kunci_klon);
    int hasil = ambil_klon_terkunci(fd, tujuan, panjang);
    pthread_mutex_unlock(&kunci_klon);
    return hasil;
}

static int ambil_klon_terkunci(int fd, const struct sockaddr *tujuan, socklen_t panjang) {
    int i, bebas = -1;
    for (i = 0; i < MAX_KLON; i++) {
        if (klon[i].dipakai && klon[i].fd_asli == fd &&
            sama_tujuan(&klon[i].tujuan, klon[i].panjang_tujuan, tujuan, panjang))
            return klon[i].fd_klon;
        if (!klon[i].dipakai && bebas < 0) bebas = i;
    }
    if (bebas < 0) {
        errno = EMFILE;
        return -1;
    }
    int s = socket(tujuan->sa_family, SOCK_DGRAM, 0);
    if (s < 0) return -1;
    if (connect(s, tujuan, panjang) != 0) {
        int e = errno;
        real_close(s);
        errno = e;
        return -1;
    }
    klon[bebas].fd_asli = fd;
    memcpy(&klon[bebas].tujuan, tujuan, panjang);
    klon[bebas].panjang_tujuan = panjang;
    klon[bebas].fd_klon = s;
    klon[bebas].dipakai = 1;
    return s;
}

static void buang_klon(int fd) {
    pthread_mutex_lock(&kunci_klon);
    int i;
    for (i = 0; i < MAX_KLON; i++) {
        if (klon[i].dipakai && klon[i].fd_asli == fd) {
            real_close(klon[i].fd_klon);
            klon[i].dipakai = 0;
        }
    }
    pthread_mutex_unlock(&kunci_klon);
}

/* --- penghapus ";rport" dari header SIP (di tempat, tanpa ubah panjang
 * total secara semantik: token diganti spasi agar offset body tetap) --- */
static int looks_like_sip(const unsigned char *p, size_t n) {
    static const char *metode[] = {
        "INVITE ", "ACK ", "BYE ", "CANCEL ", "OPTIONS ", "REGISTER ",
        "REFER ", "NOTIFY ", "SUBSCRIBE ", "MESSAGE ", "INFO ", "PRACK ",
        "UPDATE ", "PUBLISH ", "SIP/2.0 ",
    };
    size_t i;
    for (i = 0; i < sizeof(metode) / sizeof(metode[0]); i++) {
        size_t m = strlen(metode[i]);
        if (n >= m && memcmp(p, metode[i], m) == 0) return 1;
    }
    return 0;
}

/* Salin buf ke out (kapasitas sama), hapus ";rport[=angka]" di header saja.
 * Kembalikan panjang (sama dengan n). */
static size_t strip_rport(const unsigned char *buf, size_t n, unsigned char *out) {
    memcpy(out, buf, n);
    if (!looks_like_sip(buf, n)) return n;
    /* Batas header = baris kosong \r\n\r\n pertama. */
    size_t batas = n;
    size_t i;
    for (i = 0; i + 3 < n; i++) {
        if (out[i] == '\r' && out[i + 1] == '\n' && out[i + 2] == '\r' && out[i + 3] == '\n') {
            batas = i;
            break;
        }
    }
    for (i = 0; i + 6 <= batas; i++) {
        if (memcmp(out + i, ";rport", 6) == 0) {
            size_t j = i;
            for (size_t k = 0; k < 6 && j < batas; k++) out[j++] = ' ';
            /* Telan "=angka" bila ada (bentuk balasan: ;rport=1234). */
            if (j < batas && out[j] == '=') {
                out[j++] = ' ';
                while (j < batas && out[j] >= '0' && out[j] <= '9') out[j++] = ' ';
            }
            i = j;
        }
    }
    return n;
}

/* --- pengiriman: utamakan connect() pada socket asli (satu peer) --- */
/* Socket UDP dalam konfigurasi spike ini hanya punya SATU peer (RTP per
 * kaki panggilan; SIP jalan lewat TCP sehingga tidak memakai shim ini).
 * connect() sekali + send() mempertahankan port sumber = port socket asli,
 * sehingga balasan (Via/Contact/SDP) kembali ke socket yang dibaca. Bila
 * socket ternyata sudah ter-connect ke peer lain, atau connect() gagal,
 * jatuh ke jalur klon (v1). */
static ssize_t kirim_lewat_klon(int fd, const void *buf, size_t len, int flags,
                                const struct sockaddr *tujuan, socklen_t panjang);

static ssize_t kirim(int fd, const void *buf, size_t len, int flags,
                     const struct sockaddr *tujuan, socklen_t panjang) {
    pthread_mutex_lock(&kunci_klon);
    struct sockaddr_storage peer;
    socklen_t plen = sizeof(peer);
    if (getpeername(fd, (struct sockaddr *)&peer, &plen) == 0) {
        /* Sudah ter-connect (oleh aplikasi atau oleh shim sebelumnya). */
        if (sama_tujuan(&peer, plen, tujuan, panjang)) {
            pthread_mutex_unlock(&kunci_klon);
            if (len > 0 && len <= 65507) {
                unsigned char tmp[65507];
                strip_rport((const unsigned char *)buf, len, tmp);
                return send(fd, tmp, len, flags);
            }
            return send(fd, buf, len, flags);
        }
        pthread_mutex_unlock(&kunci_klon);
        jejak_connect(fd, tujuan, panjang, "KLON(peer-beda)");
        return kirim_lewat_klon(fd, buf, len, flags, tujuan, panjang);
    }
    /* Belum ter-connect: coba connect() socket asli ke tujuan. */
    if (connect(fd, tujuan, panjang) == 0) {
        pthread_mutex_unlock(&kunci_klon);
        jejak_connect(fd, tujuan, panjang, "CONNECT-OK");
        if (len > 0 && len <= 65507) {
            unsigned char tmp[65507];
            strip_rport((const unsigned char *)buf, len, tmp);
            return send(fd, tmp, len, flags);
        }
        return send(fd, buf, len, flags);
    }
    pthread_mutex_unlock(&kunci_klon);
    jejak_connect(fd, tujuan, panjang, "CONNECT-GAGAL->KLON");
    return kirim_lewat_klon(fd, buf, len, flags, tujuan, panjang);
}

/* Kirim lewat klon; kembalikan jumlah byte atau -1. */
static ssize_t kirim_lewat_klon(int fd, const void *buf, size_t len, int flags,
                                const struct sockaddr *tujuan, socklen_t panjang) {
    int c = ambil_klon(fd, tujuan, panjang);
    if (c < 0) return -1;
    if (len > 0 && len <= 65507) {
        unsigned char tmp[65507];
        size_t n = strip_rport((const unsigned char *)buf, len, tmp);
        (void)n;
        return send(c, tmp, len, flags);
    }
    return send(c, buf, len, flags);
}

ssize_t sendto(int fd, const void *buf, size_t len, int flags,
               const struct sockaddr *tujuan, socklen_t panjang) {
    resolve();
    if (tujuan == NULL) return real_sendto(fd, buf, len, flags, tujuan, panjang);
    if (!socket_adalah_udp(fd)) return real_sendto(fd, buf, len, flags, tujuan, panjang);
    return kirim(fd, buf, len, flags, tujuan, panjang);
}

ssize_t sendmsg(int fd, const struct msghdr *msg, int flags) {
    resolve();
    if (msg == NULL || msg->msg_name == NULL)
        return real_sendmsg(fd, msg, flags);
    if (!socket_adalah_udp(fd)) return real_sendmsg(fd, msg, flags);
    /* Gabungkan iov menjadi satu buffer (pesan SIP/RTP < 64 KB). */
    size_t total = 0;
    for (size_t i = 0; i < msg->msg_iovlen; i++) total += msg->msg_iov[i].iov_len;
    if (total == 0 || total > 65507) {
        errno = EMSGSIZE;
        return -1;
    }
    unsigned char *tmp = (unsigned char *)malloc(total);
    if (!tmp) return -1;
    size_t off = 0;
    for (size_t i = 0; i < msg->msg_iovlen; i++) {
        memcpy(tmp + off, msg->msg_iov[i].iov_base, msg->msg_iov[i].iov_len);
        off += msg->msg_iov[i].iov_len;
    }
    ssize_t r = kirim(fd, tmp, total, flags,
                      (const struct sockaddr *)msg->msg_name,
                      msg->msg_namelen);
    free(tmp);
    return r;
}

int sendmmsg(int fd, struct mmsghdr *msgs, unsigned int n, int flags) {
    resolve();
    unsigned int i;
    for (i = 0; i < n; i++) {
        ssize_t r = sendmsg(fd, &msgs[i].msg_hdr, flags);
        if (r < 0) return (i == 0) ? -1 : (int)i;
        msgs[i].msg_len = (unsigned int)r;
    }
    return (int)n;
}

int close(int fd) {
    resolve();
    buang_klon(fd);
    return real_close(fd);
}

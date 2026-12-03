#!/usr/bin/env python3
"""Entry point MCP plugin crm-channels — memanggil code/mcp_server.py --plugin <nama>. Stdlib saja."""
import os
import sys
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent
sys.argv = [sys.argv[0], str(BASE / 'code' / 'mcp_server.py'),
            '--plugin', 'crm-channels'] + sys.argv[1:]
os.execv(sys.executable, [sys.executable] + sys.argv[1:])

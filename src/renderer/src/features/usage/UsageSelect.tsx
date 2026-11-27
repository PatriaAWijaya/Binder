import type { AppTextKey } from "@openbot/i18n";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@openbot/ui";
import { useText } from "@openbot/ui/text";

/**
 * The header filters share one chip dropdown so the metric and period read as the same kind of
 * control as the agent picker beside them. The Usage audit tabs reuse it for their filters.
 */
export function UsageSelect<Value extends string>(props: {
  label: string;
  options: readonly Value[];
  optionLabels: Record<Value, AppTextKey>;
  value: Value;
  onChange: (value: Value) => void;
}) {
  const { t } = useText();
  const optionLabel = (value: Value): AppTextKey => props.optionLabels[value];
  return (
    <Select<Value>
      options={[...props.options]}
      value={props.value}
      onChange={(value) => {
        if (value) props.onChange(value);
      }}
      itemComponent={(itemProps) => (
        <SelectItem item={itemProps.item}>{t(optionLabel(itemProps.item.rawValue))}</SelectItem>
      )}
    >
      <SelectTrigger size="sm" aria-label={props.label}>
        <SelectValue<Value>>{(selection) => t(optionLabel(selection.selectedOption()))}</SelectValue>
      </SelectTrigger>
      <SelectContent />
    </Select>
  );
}

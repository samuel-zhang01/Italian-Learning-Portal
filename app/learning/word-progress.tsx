import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import "./word-progress.css";

type WordProgressProps = {
  label: string;
  value: number;
  max: number;
  valueLabel?: string;
};

export function WordProgress({ label, value, max, valueLabel }: WordProgressProps) {
  return (
    <ProgressBar
      label={label}
      value={value}
      max={max}
      isLabelHidden
      formatValueLabel={valueLabel === undefined ? undefined : () => valueLabel}
    />
  );
}

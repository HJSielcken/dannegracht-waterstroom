<!-- Range input with its label and current value on one line above it. -->
<script lang="ts">
  interface Props {
    label: string;
    value: number;
    min: number;
    max: number;
    step: number;
    /** The value as shown, with its unit. */
    display: string;
    oninput: (value: number) => void;
  }

  let { label, value, min, max, step, display, oninput }: Props = $props();
</script>

<label class="slider">
  <span class="head">
    <span>{label}</span>
    <output>{display}</output>
  </span>
  <input
    type="range"
    {min}
    {max}
    {step}
    {value}
    oninput={(e) => oninput(e.currentTarget.valueAsNumber)}
  />
</label>

<style>
  .slider {
    display: block;
    margin: 10px 0;
  }

  .head {
    display: flex;
    justify-content: space-between;
    gap: 8px;
    font-size: 13px;
  }

  output {
    font-variant-numeric: tabular-nums;
    font-weight: 600;
  }

  input {
    display: block;
    width: 100%;
    margin: 4px 0 0;
    accent-color: var(--accent);
  }
</style>

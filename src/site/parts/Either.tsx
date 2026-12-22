// Two words side by side, one of them on: "Buys" or "Ships".
import { Toggle } from "@base-ui/react/toggle";
import { ToggleGroup } from "@base-ui/react/toggle-group";

type Props<T extends string> = { label: string; value: T; choices: { value: T; text: string }[]; onPick: (value: T) => void };

export function Either<T extends string>({ label, value, choices, onPick }: Props<T>) {
  return (
    // Pressing the one that is on would turn it off, and one of them always has to be on.
    <ToggleGroup className="either" aria-label={label} value={[value]} onValueChange={([next]) => next && onPick(next as T)}>
      {choices.map((c) => (
        <Toggle key={c.value} value={c.value}>
          {c.text}
        </Toggle>
      ))}
    </ToggleGroup>
  );
}

import { For } from "solid-js";
import { Button } from "../../button";

export interface MessageOptionButtonsProps {
  /** The option labels, in the order the agent listed them. */
  options: string[];
  /** True while a picked option sends: the buttons take no second tap. */
  disabled?: boolean | undefined;
  /** Sends the picked label as the reader's message. */
  onPick: (option: string) => void;
}

/**
 * The options of an agent message as buttons, under the message text. One tap sends the whole
 * label as the reader's answer, so the reader never types an option the agent already wrote.
 */
export function MessageOptionButtons(props: MessageOptionButtonsProps) {
  return (
    <div class="message-option-buttons">
      <For each={props.options}>
        {(option) => (
          <Button
            type="button"
            variant="ghost"
            class="message-option-button"
            disabled={props.disabled}
            onClick={() => props.onPick(option)}
          >
            {option}
          </Button>
        )}
      </For>
    </div>
  );
}

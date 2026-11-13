/** A button that opens a web page. */
export interface LinkButton {
  /** Text of the button. */
  label: string;
  /** Page the button opens. */
  url: string;
  /** Emoji shown before the text. */
  emoji?: string;
}

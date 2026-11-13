/** A command or event module that the generated list imports. */
export interface Entry {
  /** Folder or file name without extension, e.g. `ping` or `blackdesert`. */
  name: string;
  /** The TypeScript file that has to be imported. */
  file: string;
}

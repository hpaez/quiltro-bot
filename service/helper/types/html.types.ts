import type { ParentNode } from 'domhandler';

/** Where to search in a page, and what to search for. */
export interface HtmlQuery {
  /** The page, or an element of it, to search inside. */
  root: ParentNode;
  /** CSS selector; `:scope` is the root itself. */
  selector: string;
}

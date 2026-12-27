import { selectAll } from 'css-select';
import type { ChildNode, Document, Element, ParentNode } from 'domhandler';
import { isTag, isText } from 'domhandler';
import { getAttributeValue, textContent } from 'domutils';
import { parse } from 'parse5';
import { adapter } from 'parse5-htmlparser2-tree-adapter';
import type { HtmlQuery } from './types/html.types';

/**
 * Reads a page the way a browser does, also when its HTML is broken.
 *
 * @param html - The page.
 * @returns The document, to search in it.
 */
export const parseHtml = (html: string): Document =>
  parse(html, { treeAdapter: adapter, scriptingEnabled: false });

/**
 * @param query - Where to search and the selector.
 * @returns Every element that matches, in the order of the page.
 */
export const findAll = ({ root, selector }: HtmlQuery): Element[] =>
  selectAll<ParentNode | ChildNode, Element>(selector, root, { context: root });

/**
 * @param query - Where to search and the selector.
 * @returns The first element that matches, or `undefined` when none does.
 */
export const findFirst = (query: HtmlQuery): Element | undefined =>
  findAll(query)[0];

/**
 * @param element - The element, if there is one.
 * @returns All the text inside it, or `''` without an element.
 */
export const textOf = (element?: Element): string =>
  element ? textContent(element) : '';

/**
 * Reads the text of an element, leaving out what is inside some of its descendants.
 *
 * @param query - The element, and the selector of the descendants to leave out.
 * @returns The rest of the text.
 */
export function textWithout({ root, selector }: HtmlQuery): string {
  const skipped = new Set<ChildNode>(findAll({ root, selector }));
  const read = (node: ChildNode): string => {
    if (skipped.has(node)) {
      return '';
    }
    if (isText(node)) {
      return node.data;
    }
    return isTag(node) ? node.children.map(read).join('') : '';
  };
  return root.children.map(read).join('');
}

/**
 * @param element - The element, if there is one.
 * @param name - Name of the attribute.
 * @returns Its value, or `undefined` when the element or the attribute is missing.
 */
export const attributeOf = (
  element: Element | undefined,
  name: string,
): string | undefined =>
  element ? getAttributeValue(element, name) : undefined;

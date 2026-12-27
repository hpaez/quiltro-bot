import { describe, expect, it } from 'vitest';
import {
  attributeOf,
  findAll,
  findFirst,
  parseHtml,
  textOf,
  textWithout,
} from '../../../service/helper/html';

const PAGE = parseHtml(`
  <ul class="outer">
    <li><a href="/one?a=1&amp;b=2">One</a> first</li>
    <li>Two<ul><li>Nested &amp; deep</li></ul></li>
  </ul>
  <table><tr><td bgcolor="#b9d2ec">Cell</td></tr></table>
  <noscript><p class="fallback">No script</p></noscript>`);

describe('findAll and findFirst', () => {
  it('[ERROR] find nothing when no element matches', () => {
    expect(findAll({ root: PAGE, selector: '.missing' })).toEqual([]);
    expect(findFirst({ root: PAGE, selector: '.missing' })).toBeUndefined();
  });

  it('[ERROR] refuse a selector that is not valid', () => {
    expect(() => findAll({ root: PAGE, selector: 'li[' })).toThrow();
  });

  it('[SUCCESS] find elements in the order of the page', () => {
    const items = findAll({ root: PAGE, selector: '.outer > li' });

    expect(items.map(item => textOf(item).trim())).toEqual([
      'One first',
      'TwoNested & deep',
    ]);
  });

  it('[SUCCESS] search only inside the root, which `:scope` names', () => {
    const list = findFirst({ root: PAGE, selector: '.outer' });

    expect(list).toBeDefined();
    expect(
      list && findAll({ root: list, selector: ':scope > li' }),
    ).toHaveLength(2);
    expect(list && findAll({ root: list, selector: 'li' })).toHaveLength(3);
  });

  it('[SUCCESS] read broken HTML like a browser', () => {
    expect(
      findAll({ root: PAGE, selector: 'table > tbody > tr > td' }),
    ).toHaveLength(1);
    expect(
      findAll({ root: PAGE, selector: 'td[bgcolor="#B9D2EC"]' }),
    ).toHaveLength(1);
    expect(findAll({ root: PAGE, selector: 'p.fallback' })).toHaveLength(1);
  });
});

describe('textOf and textWithout', () => {
  it('[ERROR] textOf gives an empty text without an element', () => {
    expect(textOf(undefined)).toBe('');
  });

  it('[SUCCESS] textWithout leaves out the text of some descendants', () => {
    const [root] = findAll({ root: PAGE, selector: '.outer > li' });

    expect(root && textWithout({ root, selector: 'a' })).toBe(' first');
    expect(root && textWithout({ root, selector: 'b' })).toBe('One first');
  });
});

describe('attributeOf', () => {
  it('[ERROR] gives nothing without the element or the attribute', () => {
    const link = findFirst({ root: PAGE, selector: 'a' });

    expect(attributeOf(undefined, 'href')).toBeUndefined();
    expect(attributeOf(link, 'title')).toBeUndefined();
  });

  it('[SUCCESS] reads the value with its entities decoded', () => {
    const link = findFirst({ root: PAGE, selector: 'a' });

    expect(attributeOf(link, 'href')).toBe('/one?a=1&b=2');
  });
});

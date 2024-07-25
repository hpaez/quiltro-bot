/**
 * Slugifies the input text by removing special characters, converting to lowercase, and replacing spaces with dashes.
 *
 * @param {string} text - The text to slugify
 * @return {string} The slugified text
 */
export const slugify = (text: string): string => {
  const formattedText = text
    .toString()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^\w-]+/g, '')
    .replace(/--+/g, '-');

  return formattedText;
};

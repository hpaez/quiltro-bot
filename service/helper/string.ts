export const formatStringToSlug = (text: string): string => {
  const formattedText = text
    .toLowerCase()
    .replace(/ /g, '-')
    .replace(/[^\w-]/g, '');
  return formattedText;
};

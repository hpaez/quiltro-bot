import { SearchResult, SnakeCaseKeys } from './type';

export const findItemByName = <T extends SearchResult>(
  keyword: string,
  array: T[],
): T => {
  const foundItem = array.find(item => {
    const itemName = item.name.toLowerCase();
    return itemName.includes(keyword.toLowerCase());
  });

  return foundItem || ({} as T);
};

export const camelToSnakeCase = (str: string): string =>
  str.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);

export const convertKeysToSnakeCase = <T>(obj: T): SnakeCaseKeys<T> => {
  if (typeof obj !== 'object' || obj === null) {
    return obj as SnakeCaseKeys<T>;
  }

  if (Array.isArray(obj)) {
    return obj.map(item => convertKeysToSnakeCase(item)) as SnakeCaseKeys<T>;
  }

  const snakeCaseObj = {} as SnakeCaseKeys<T>;

  for (const key in obj) {
    if (Object.prototype.hasOwnProperty.call(obj, key)) {
      const snakeCaseKey = camelToSnakeCase(key) as keyof SnakeCaseKeys<T>;
      snakeCaseObj[snakeCaseKey] = convertKeysToSnakeCase(
        obj[key],
      ) as SnakeCaseKeys<T>[keyof SnakeCaseKeys<T>];
    }
  }

  return snakeCaseObj;
};

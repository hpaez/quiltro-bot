type Primitive = string | number | boolean;

type SnakeCaseKeys<T> = T extends Primitive
  ? T
  : T extends Array<infer U>
  ? Array<SnakeCaseKeys<U>>
  : {
      [K in keyof T as Uncapitalize<CamelToSnakeCase<string & K>>]: SnakeCaseKeys<T[K]>;
    };

type CamelToSnakeCase<S extends string> = S extends `${infer T}${infer U}`
  ? `${Uncapitalize<T> extends Lowercase<T> ? Uncapitalize<T> : `_${Uncapitalize<T>}`}${CamelToSnakeCase<U>}`
  : S;

export const formatStringToSlug = (text: string): string => {
  const formattedText = text.toLowerCase().replace(/ /g, '-').replace(/[^\w-]/g, '');
  return formattedText;
};

export const camelToSnakeCase = (str: string): string => {
  return str.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
};

export const convertKeysToSnakeCase = <T>(obj: T): SnakeCaseKeys<T> => {
  if (typeof obj !== 'object' || obj === null) {
    return obj as SnakeCaseKeys<T>;
  }

  if (Array.isArray(obj)) {
    return obj.map((item) => convertKeysToSnakeCase(item)) as SnakeCaseKeys<T>;
  }

  const snakeCaseObj = {} as SnakeCaseKeys<T>;

  for (const key in obj) {
    if (Object.prototype.hasOwnProperty.call(obj, key)) {
      const snakeCaseKey = camelToSnakeCase(key) as keyof SnakeCaseKeys<T>;
      snakeCaseObj[snakeCaseKey] = convertKeysToSnakeCase(obj[key]) as SnakeCaseKeys<T>[keyof SnakeCaseKeys<T>];
    }
  }

  return snakeCaseObj;
};

type Primitive = string | number | boolean;

type CamelToSnakeCase<S extends string> = S extends `${infer T}${infer U}`
  ? `${Uncapitalize<T> extends Lowercase<T>
      ? Uncapitalize<T>
      : `_${Uncapitalize<T>}`}${CamelToSnakeCase<U>}`
  : S;

export type SnakeCaseKeys<T> = T extends Primitive
  ? T
  : T extends Array<infer U>
    ? Array<SnakeCaseKeys<U>>
    : {
        [
          K in keyof T as Uncapitalize<CamelToSnakeCase<string & K>>
        ]: SnakeCaseKeys<T[K]>;
      };

export interface SearchResult {
  name: string;
  [key: string]: Primitive;
}

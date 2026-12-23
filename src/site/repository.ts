/** Where the code is on GitHub. The publish action fills it in, so it is empty in a copy built on a computer. */
declare const __REPOSITORY__: string;
export const REPOSITORY: string = __REPOSITORY__;
/** The address of a file in it. */
export const fileOnGitHub = (path: string): string => `${REPOSITORY}/blob/main/${path}`;

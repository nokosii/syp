// Search reads bounded pages so a larger corpus never loads all vectors at once.
export const MAX_INDEX_CHUNKS=10000;
export const SEARCH_PAGE_SIZE=256;

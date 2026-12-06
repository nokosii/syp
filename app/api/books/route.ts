import {collectionBooks} from '@/lib/collection-books';
import {bookStatus} from '@/lib/collection-book-server';
import {handleError,response} from '@/lib/server';
export async function GET(){try{return response({books:await Promise.all(collectionBooks.map(bookStatus))});}catch(e){return handleError(e);}}

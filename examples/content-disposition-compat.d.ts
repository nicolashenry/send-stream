import type { CreateOptions } from 'content-disposition';
import type { Range } from 'range-parser';

// Keep @types/koa's legacy `contentDisposition.Options` reference working with content-disposition v2.
declare module 'content-disposition' {
	export type Options = CreateOptions;
}

// Keep @types/express-serve-static-core compatible with range-parser v2.
declare module 'range-parser' {
	export interface Options {
		combine?: boolean;
	}

	export interface Ranges extends Array<Range> {
		type: string;
	}
}

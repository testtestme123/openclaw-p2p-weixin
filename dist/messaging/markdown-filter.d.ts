/**
 * Streaming markdown filter — character-level state machine that strips
 * unsupported markdown syntax on-the-fly.
 *
 * Outputs as much filtered text as possible on each `feed()` call, only
 * holding back the minimum characters needed for pattern disambiguation
 * (e.g. a trailing `*` that might become `***`).
 *
 * Constructs passed through (not filtered):
 * - Code fences (```)
 * - Inline code (`)
 * - Tables (|...|)
 * - Horizontal rules (---, ***, ___)
 * - Bold (**)
 * - Italic/bold-italic wrapping non-CJK content
 *
 * Constructs filtered (markers stripped, content kept):
 * - Italic/bold-italic wrapping CJK content
 * - Headings H5/H6 (#####, ######)
 * - Images (![alt](url)) — removed entirely
 *
 * States:
 * - **sol** (start-of-line): checks for line-start patterns (```, >, #####, indent)
 * - **body**: scans for inline patterns (![, ~~, ***) and outputs safe chars
 * - **fence**: inside a fenced code block, passes through until closing ```
 * - **inline**: accumulating content inside an inline marker pair
 */
export declare class StreamingMarkdownFilter {
    private buf;
    private fence;
    private sol;
    private inl;
    feed(delta: string): string;
    flush(): string;
    private pump;
    /** Inside a code fence: pass content and markers through verbatim. */
    private pumpFence;
    /** At start of line: detect and consume line-start patterns, then transition to body. */
    private pumpSOL;
    /** Scan line body for inline pattern triggers; output safe chars eagerly. */
    private pumpBody;
    /** Accumulate inline content until closing marker is found. */
    private pumpInline;
    private static containsCJK;
}
//# sourceMappingURL=markdown-filter.d.ts.map
/**
 * The journey owns its scroll position: the browser must never restore a previous one. (The pages, which scroll as pages do, leave
 * that to it.) As a module it holds nothing up: held up here by a plain script, Safari reads on ahead, and asks for every
 * photograph in the text version that nobody has opened.
 */
export const OwnsItsScroll = () => <script type="module" dangerouslySetInnerHTML={{ __html: "if('scrollRestoration' in history)history.scrollRestoration='manual';" }} />;

/** The journey owns its scroll position: the browser must never restore a previous one. (The pages, which scroll as pages do, leave that to it.) */
export const OwnsItsScroll = () => <script dangerouslySetInnerHTML={{ __html: "if('scrollRestoration' in history)history.scrollRestoration='manual';" }} />;

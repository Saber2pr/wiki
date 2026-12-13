import React from 'react'

// Webpack removes the unused branch per entry, keeping the standalone renderer eager.
export const Markdown: React.FC = __WIKI_BUILD__
  ? require('./wiki-markdown').WikiMarkdown
  : require('./renderer').Markdown

function parseInline(text) {
  return text
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(?<!\*)\*(?!\*)(.+?)(?<!\*)\*(?!\*)/g, '<em>$1</em>')
    .replace(/`(.+?)`/g, '<code class="rounded bg-greige-100 px-1 py-0.5 text-xs font-mono dark:bg-white/10">$1</code>')
}

function isTableRow(line) {
  return /^\s*\|/.test(line) && /\|\s*$/.test(line)
}

function isSeparatorRow(line) {
  return /^\s*\|[\s:_-]+\|/.test(line) && !/[a-zA-Z0-9]/.test(line)
}

function parseTableCells(line) {
  return line
    .replace(/^\s*\|/, '')
    .replace(/\|\s*$/, '')
    .split('|')
    .map((cell) => cell.trim())
}

export default function MarkdownText({ text }) {
  if (!text) return null

  const lines = text.split('\n')
  const elements = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]

    // Headers
    if (/^#{1,3}\s/.test(line)) {
      const content = line.replace(/^#{1,3}\s+/, '')
      elements.push(
        <p key={i} className="mt-3 mb-1 text-sm font-bold text-greige-900 dark:text-white first:mt-0">
          <span dangerouslySetInnerHTML={{ __html: parseInline(content) }} />
        </p>
      )
      i++
      continue
    }

    // Tables
    if (isTableRow(line)) {
      const headerCells = parseTableCells(line)
      const rows = []
      i++

      // Skip separator row
      if (i < lines.length && isSeparatorRow(lines[i])) {
        i++
      }

      // Collect body rows
      while (i < lines.length && isTableRow(lines[i]) && !isSeparatorRow(lines[i])) {
        rows.push(parseTableCells(lines[i]))
        i++
      }

      elements.push(
        <div key={`table-${i}`} className="my-2 overflow-x-auto rounded-lg border border-greige-200 dark:border-white/10">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-greige-200 bg-greige-50 dark:border-white/10 dark:bg-white/5">
                {headerCells.map((cell, ci) => (
                  <th key={ci} className="px-3 py-2 text-left text-xs font-semibold text-greige-700 dark:text-greige-300">
                    <span dangerouslySetInnerHTML={{ __html: parseInline(cell) }} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-greige-100 dark:divide-white/5">
              {rows.map((row, ri) => (
                <tr key={ri} className="hover:bg-greige-50/50 dark:hover:bg-white/[0.02]">
                  {row.map((cell, ci) => (
                    <td key={ci} className="px-3 py-2 text-greige-700 dark:text-greige-300">
                      <span dangerouslySetInnerHTML={{ __html: parseInline(cell) }} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )
      continue
    }

    // Bullet lists (- item or * item, but not *italic*)
    if (/^\s*[-]\s/.test(line) || /^\s*\*\s+\S/.test(line)) {
      const items = []
      while (i < lines.length && (/^\s*[-]\s/.test(lines[i]) || /^\s*\*\s+\S/.test(lines[i]))) {
        const content = lines[i].replace(/^\s*[-*]\s+/, '')
        items.push(content)
        i++
      }
      elements.push(
        <ul key={`ul-${i}`} className="my-1.5 space-y-1 pl-4">
          {items.map((item, j) => (
            <li key={j} className="list-disc text-sm leading-relaxed marker:text-greige-400 dark:marker:text-greige-500">
              <span dangerouslySetInnerHTML={{ __html: parseInline(item) }} />
            </li>
          ))}
        </ul>
      )
      continue
    }

    // Numbered lists
    if (/^\s*\d+\.\s/.test(line)) {
      const items = []
      while (i < lines.length && /^\s*\d+\.\s/.test(lines[i])) {
        const content = lines[i].replace(/^\s*\d+\.\s+/, '')
        items.push(content)
        i++
      }
      elements.push(
        <ol key={`ol-${i}`} className="my-1.5 space-y-1 pl-4">
          {items.map((item, j) => (
            <li key={j} className="list-decimal text-sm leading-relaxed marker:text-greige-400 dark:marker:text-greige-500">
              <span dangerouslySetInnerHTML={{ __html: parseInline(item) }} />
            </li>
          ))}
        </ol>
      )
      continue
    }

    // Blank lines
    if (line.trim() === '') {
      elements.push(<div key={i} className="h-2" />)
      i++
      continue
    }

    // Regular paragraph
    elements.push(
      <p key={i} className="text-sm leading-relaxed">
        <span dangerouslySetInnerHTML={{ __html: parseInline(line) }} />
      </p>
    )
    i++
  }

  return <div className="space-y-0.5">{elements}</div>
}

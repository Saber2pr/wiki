// Keep the home link visible; CSS truncates it if even home + More cannot fit.
export const getVisibleNavCount = (widths: number[], available: number, moreWidth: number) => {
  if (!widths.length) return 0
  if (widths.reduce((sum, width) => sum + width, 0) <= available) return widths.length
  let used = 0
  let count = 0
  for (const width of widths) {
    if (used + width + moreWidth > available) break
    used += width
    count++
  }
  return Math.max(1, count)
}

export function downloadText(filename: string, text: string, mime: string) {
  const url = URL.createObjectURL(new Blob([text], { type: mime }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  // Revoke later: the browser reads the blob asynchronously, and revoking too
  // early cancels the download on slow devices.
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

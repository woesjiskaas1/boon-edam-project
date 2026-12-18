export function downloadCsv(fileName, rows) {
  const text = rows.map((row) => row.map((cell) => {
    const value = String(cell ?? "");
    const safeValue = /^\s*[=+\-@]/.test(value) ? `'${value}` : value;
    return `"${safeValue.replace(/"/g, '""')}"`;
  }).join(";")).join("\r\n");

  // De UTF-8-BOM helpt Excel de tekens correct te lezen.
  const url = URL.createObjectURL(new Blob(["\uFEFF", text], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

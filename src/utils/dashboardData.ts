const embeddedData = document.getElementById('copc-data');
const dataFiles = embeddedData?.textContent
  ? new Map(Object.entries(JSON.parse(embeddedData.textContent) as Record<string, string>))
  : null;

export async function fetchDashboardData(path: string): Promise<Response> {
  if (!dataFiles) return fetch(`${import.meta.env.BASE_URL}data/${path}`);

  const compressed = dataFiles.get(path);
  if (!compressed) return new Response(null, { status: 404 });

  const bytes = Uint8Array.from(atob(compressed), (character) => character.charCodeAt(0));
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream, { headers: { 'Content-Type': 'application/json' } });
}

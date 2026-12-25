// Server der Apokalypse-Stadt. Erste Fassung: sagt nur, dass sie da ist.
export default {
  async fetch() {
    return Response.json({ da: true, version: 0 }, { headers: { 'access-control-allow-origin': '*' } });
  }
};

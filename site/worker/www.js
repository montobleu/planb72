// Stuurt www.planb72.org door naar planb72.org (zie wrangler.www.jsonc). Geen logging, geen cookies.
export default {
  fetch(request) {
    const url = new URL(request.url);
    return Response.redirect(`https://planb72.org${url.pathname}${url.search}`, 301);
  },
};

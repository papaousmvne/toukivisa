// The address of the list holds the search and the filters of the visitor.
// Someone who comes from elsewhere gets the whole list.
const previous = document.referrer ? new URL(document.referrer) : null;

if (previous?.origin === location.origin && previous.pathname === "/") {
  for (const link of document.querySelectorAll<HTMLAnchorElement>(
    'a[href="/"]',
  )) {
    link.href = previous.pathname + previous.search;
  }
}

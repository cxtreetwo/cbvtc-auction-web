# CBVTC Auction Web

An English-language, browser-local sealed-bid auction frontend built with HTML, CSS, and vanilla JavaScript.

## Interface

- Forty sample auction lots, with search, categories, sorting, and pagination.
- A fixed sample user switches between a blue Bidder workspace and a green Auctioneer workspace.
- Bidders browse eligible lots, submit one simulated bid per auction, track their status, open bids voluntarily, and download a personal JSON receipt.
- Auctioneers create and edit drafts, publish their own lots, monitor opening, recover unopened sample records after the opening deadline, and settle once all submissions are open.
- Owners cannot bid on their own auctions. Sealed prices stay hidden in other participants' and auctioneers' interface views, including activity records.
- Details show deadlines, stage progress, next actions, opening provenance, final rankings, and a local result consistency check.
- Records and list preferences are stored in the current browser. CSV exports contain the current user's workspace records.

## Run locally

Serve this directory with a static web server, for example:

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000 in your browser. No build step or backend is required.

## GitHub Pages

This repository publishes from the root of the `main` branch. All frontend assets use relative paths.

## Scope

All identities, bids, and balances are simulated. Price hiding is an interface behavior; sample prices remain readable in source and browser storage. Role switching is not authentication. Local deadline checks are not a cryptographic time lock, and recovery does not execute a cryptographic protocol. Downloaded receipts are unsigned local records. Protocol verification is explicitly marked as not connected. No real payment is processed.

This repository contains frontend assets only. It does not contain research papers, protocol implementations, backend services, private keys, proofs, or experimental code.

## License

The frontend code in this repository is covered by the existing MIT License. Material not included in this repository is outside that license's scope.


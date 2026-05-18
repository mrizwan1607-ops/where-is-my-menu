# User Flow & Admin Flow Diagram

```mermaid
graph TD
    %% User Flow
    A([User Digital Signage Dashboard]) --> B[Ad Bidding Section]
    B --> C[Billboard List Page: Available Billboards & Dimensions]
    C -->|Select Billboard| D[Billboard Details Page: Name, Dimension, Photo, Location]
    D -->|Proceed to Preview| E[Ad Preview Page: Ad Mock-up on Billboard]
    E -->|Confirm Preview| F[Submit & Schedule Page: Timing, Phone Number]
    F -->|Submit Bid/Ad| G([Submission Confirmation])

    %% Admin Flow
    H([Ad Provider Admin Dashboard]) --> I[List of Play Requests]
    G -.->|Sends Request Data| I
    I -->|Review| J{Approve Request?}
    J -->|Yes| K[Schedule Ad for Play]
    J -->|No| L[Reject Bid / Contact User]

    %% Styling
    classDef userPage fill:#f9f9f9,stroke:#333,stroke-width:2px;
    classDef adminPage fill:#e6f2ff,stroke:#0055cc,stroke-width:2px;
    class C,D,E,F userPage;
    class I,J,K,L adminPage;
```

create# Project Overview: Ad Bidding in User Digital Signage

## High-Level Summary
This project introduces a new **Ad Bidding** feature into the existing User Digital Signage platform. The goal is to allow users to efficiently browse available digital billboards, review their specifications, preview their advertisements in context, and submit their ad scheduling requests. Additionally, it provides an Admin interface for Ad Providers to review and manage incoming play requests.

## UX Walkthrough: User Side
1. **Available Billboards List**: Users are presented with a directory of all available billboards, prominently displaying their dimensions to help filter options.
2. **Billboard Details**: Upon selecting a specific billboard, users are taken to a detailed view showing the billboard's name, precise dimensions, a contextual photo of the billboard, and its physical location.
3. **Ad Preview**: A preview page where users can visualize how their submitted advertisement will look on the selected digital signage.
4. **Submit & Schedule**: The final step where users confirm their submission to play the ad. They will specify their desired timing/schedule and provide their phone number for contact and bidding confirmation.

## UX Walkthrough: Ad Provider Admin
1. **Ad Provider Dashboard**: The Admin logs into the Ad Provider dashboard.
2. **Available Billboards List**: Admin is presented with a list of all available billboards, each showing their dimensions.
3. **Billboard Details**: Admin selects a billboard to view its full details — name, dimension, photo, and physical location.
4. **List of Play Requests**: Admin reviews all submitted play requests for that billboard. Each entry shows the user's phone number, desired timing, and submitted ad content.
5. **Approve/Reject Bid**: Admin approves or rejects the bid, scheduling the ad for play if approved.

## Mock Data Structure: Billboards
Example of the data structure for the billboards available in the system:
* **Billboard 1**: 
  * **Name**: Times Square Central
  * **Dimension**: 1920x1080 (16:9)
  * **Photo**: `[Image of Billboard]`
  * **Location**: New York, NY
* **Billboard 2**: 
  * **Name**: Highway 101 Giant
  * **Dimension**: 800x600 (4:3)
  * **Photo**: `[Image of Billboard]`
  * **Location**: San Francisco, CA
* **Billboard 3**: 
  * **Name**: Downtown Digital Kiosk
  * **Dimension**: 1080x1920 (9:16)
  * **Photo**: `[Image of Billboard]`
  * **Location**: Chicago, IL

## User Flow Diagram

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
    H([Ad Provider Admin Dashboard]) --> H1[Billboard List Page: Available Billboards & Dimensions]
    H1 -->|Select Billboard| H2[Billboard Details Page: Name, Dimension, Photo, Location]
    H2 -->|View Requests| I[List of Play Requests]
    G -.->|Sends Request Data| I
    I -->|Review| J{Approve Request?}
    J -->|Yes| K[Schedule Ad for Play]
    J -->|No| L[Reject Bid / Contact User]

    classDef userPage fill:#f9f9f9,stroke:#333,stroke-width:2px;
    classDef adminPage fill:#e6f2ff,stroke:#0055cc,stroke-width:2px;
    class C,D,E,F userPage;
    class H1,H2,I,J,K,L adminPage;

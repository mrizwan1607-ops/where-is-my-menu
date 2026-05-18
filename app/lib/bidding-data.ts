export interface Billboard {
  id: string;
  name: string;
  dimension: string;
  aspectRatio: string;
  photoUrl: string;
  videoUrl?: string;
  location: string;
}

export interface PlayRequest {
  id: string;
  billboardId: string;
  phoneNumber: string;
  timing: string;
  adContentUrl: string;
  status: "pending" | "approved" | "rejected";
}

export const BILLBOARDS: Billboard[] = [
  {
    id: "bb-1",
    name: "Times Square Central",
    dimension: "1920x1080",
    aspectRatio: "16:9",
    photoUrl: "https://images.unsplash.com/photo-1555169873-19cb7334419d?auto=format&fit=crop&q=80&w=800",
    videoUrl: "https://www.w3schools.com/html/mov_bbb.mp4",
    location: "New York, NY",
  },
  {
    id: "bb-2",
    name: "Highway 101 Giant",
    dimension: "800x600",
    aspectRatio: "4:3",
    photoUrl: "https://images.unsplash.com/photo-1542204165-65bf26472b9b?auto=format&fit=crop&q=80&w=800",
    location: "San Francisco, CA",
  },
  {
    id: "bb-3",
    name: "Downtown Digital Kiosk",
    dimension: "1080x1920",
    aspectRatio: "9:16",
    photoUrl: "https://images.unsplash.com/photo-1580196969807-cc6de06c05be?auto=format&fit=crop&q=80&w=800",
    location: "Chicago, IL",
  },
];

export const MOCK_REQUESTS: PlayRequest[] = [
  {
    id: "req-1",
    billboardId: "bb-1",
    phoneNumber: "+1 (555) 123-4567",
    timing: "May 10 - May 17, 24/7",
    adContentUrl: "https://images.unsplash.com/photo-1542204165-65bf26472b9b?auto=format&fit=crop&q=80&w=800",
    status: "pending",
  },
  {
    id: "req-2",
    billboardId: "bb-2",
    phoneNumber: "+1 (555) 987-6543",
    timing: "June 1 - June 30, Weekends only",
    adContentUrl: "https://images.unsplash.com/photo-1580196969807-cc6de06c05be?auto=format&fit=crop&q=80&w=800",
    status: "approved",
  },
];

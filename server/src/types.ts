export interface Reservation {
  id: number;
  showtime_id: number;
  seat_id: number;
  status: 'held' | 'confirmed' | 'expired';
  hold_token: string;
  held_until: string;
}

export interface Movie {
  id: number;
  title: string;
  synopsis: string;
  poster_url: string;
  genre: string;
  runtime_min: number;
  rating: string;
  language: string;
}

export interface Showtime {
  id: number;
  starts_at: string;
  base_price: string;
  auditorium_id: number;
  auditorium_name: string;
}

export interface Seat {
  id: number;
  row_label: string;
  col_num: number;
  seat_type: 'standard' | 'premium' | 'recliner';
  state: 'available' | 'held' | 'booked';
  held_until: string | null;
}

export interface ShowtimeDetail {
  showtime: {
    id: number;
    starts_at: string;
    base_price: string;
    auditorium_id: number;
    auditorium_name: string;
    rows_count: number;
    cols_count: number;
    movie_title: string;
    movie_id: number;
  };
  seats: Seat[];
}
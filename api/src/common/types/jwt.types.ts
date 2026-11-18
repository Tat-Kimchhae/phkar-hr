export interface JwtPayload {
  sub: string;
  role: string;
}

export interface JwtUser {
  id: string;
  role: string;
}

export interface RefreshPayload {
  sub: string;
  jti: string;
}

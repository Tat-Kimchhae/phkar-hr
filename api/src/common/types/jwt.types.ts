export interface JwtPayload {
  sub: string;
  roles: string[];
  mcp?: boolean;
}

export interface JwtUser {
  id: string;
  roles: string[];
}

export interface RefreshPayload {
  sub: string;
  jti: string;
}

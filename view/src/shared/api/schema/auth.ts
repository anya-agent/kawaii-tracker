// Auth domain types

export interface LoginRequest {
    token: string
}

export interface LoginResponse {
    success: boolean
    message?: string
}

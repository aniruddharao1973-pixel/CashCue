package com.cashcue.app.data.remote

import com.cashcue.app.data.model.*
import com.google.gson.JsonObject
import okhttp3.ResponseBody
import retrofit2.Response
import retrofit2.http.*

interface ApiService {
    @POST("auth/login")
    suspend fun login(@Body body: LoginRequest): AuthResponse

    @POST("auth/register")
    suspend fun register(@Body body: RegisterRequest): AuthResponse

    @POST("auth/forgot-password/request")
    suspend fun requestPasswordReset(@Body body: ForgotPasswordRequest): ForgotPasswordResponse

    @POST("auth/forgot-password/verify")
    suspend fun verifyResetOtp(@Body body: VerifyOtpRequest): VerifyOtpResponse

    @POST("auth/forgot-password/reset")
    suspend fun resetPassword(@Body body: ResetPasswordRequest): MessageResponse

    @GET("auth/me")
    suspend fun me(): MeResponse

    @POST("auth/refresh")
    suspend fun refreshToken(): AuthResponse

    @GET("dashboard/summary")
    suspend fun getDashboard(): DashboardSummary

    @POST("notifications/ingest")
    suspend fun ingestNotification(@Body body: NotificationIngestRequest): NotificationIngestResponse

    @GET("transactions")
    suspend fun listTransactions(
        @Query("type") type: String? = null,
        @Query("search") search: String? = null,
        @Query("bankAccountId") bankAccountId: Int? = null,
        @Query("startDate") startDate: String? = null,
        @Query("endDate") endDate: String? = null,
        @Query("limit") limit: Int = 100
    ): TransactionListResponse

    @GET("transactions/{id}")
    suspend fun getTransaction(@Path("id") id: Int): TransactionDetailResponse

    @POST("transactions")
    suspend fun createTransaction(@Body body: CreateTransactionRequest): TransactionDetailResponse

    @PUT("transactions/{id}")
    suspend fun updateTransaction(
        @Path("id") id: Int,
        @Body body: UpdateTransactionRequest
    ): TransactionDetailResponse

    @DELETE("transactions/{id}")
    suspend fun deleteTransaction(@Path("id") id: Int): MessageResponse

    @GET("categories")
    suspend fun listCategories(): CategoryListResponse

    @POST("categories")
    suspend fun createCategory(@Body body: CreateCategoryRequest): JsonObject

    @DELETE("categories/{id}")
    suspend fun deleteCategory(@Path("id") id: Int): MessageResponse

    @GET("banks")
    suspend fun listBanks(): BankListResponse

    @POST("banks")
    suspend fun createBank(@Body body: CreateBankRequest): BankDetailResponse

    @PATCH("banks/{id}/tracking")
    suspend fun toggleBankTracking(
        @Path("id") id: Int,
        @Body body: TrackingToggleRequest
    ): BankDetailResponse

    @GET("banks/{id}/transactions")
    suspend fun getBankTransactions(@Path("id") id: Int): BankTransactionsResponse

    @DELETE("banks/{id}")
    suspend fun deleteBank(@Path("id") id: Int): MessageResponse

    @GET("reports/daily")
    suspend fun getDailyReport(@Query("month") month: String? = null): DailyReportResponse

    @GET("reports/monthly")
    suspend fun getMonthlyReport(@Query("year") year: String? = null): MonthlyReportResponse

    @GET("reports/categories")
    suspend fun getCategoryReport(@Query("type") type: String = "debit"): CategoryReportResponse

    @GET("reports/insights")
    suspend fun getInsights(@Query("month") month: String? = null): InsightsResponse

    @GET("reports/export/csv")
    suspend fun exportCsv(): Response<ResponseBody>

    @GET("reports/export/excel")
    suspend fun exportExcel(): Response<ResponseBody>

    @GET("reports/export/pdf")
    suspend fun exportPdf(): Response<ResponseBody>

    @GET("events/version")
    suspend fun getSyncVersion(): SyncVersionResponse

    @GET("settings")
    suspend fun getSettings(): SettingsResponse

    @PUT("settings/profile")
    suspend fun updateProfile(@Body body: ProfileUpdateRequest): SettingsResponse

    @PUT("settings/preferences")
    suspend fun updatePreferences(@Body body: PreferencesUpdateRequest): SettingsResponse

    @PUT("settings/pin")
    suspend fun updatePin(@Body body: PinUpdateRequest): SettingsResponse

    @POST("settings/pin/verify")
    suspend fun verifyPin(@Body body: PinVerifyRequest): PinVerifyResponse

    @GET("settings/security-activity")
    suspend fun getSecurityActivity(): SecurityActivityResponse

    @GET("settings/backup")
    suspend fun exportBackup(): JsonObject

    @POST("settings/restore")
    suspend fun restoreBackup(@Body body: JsonObject): MessageResponse
}

package com.cashcue.app.data.model

import com.google.gson.annotations.SerializedName

data class LoginRequest(
    val email: String,
    val password: String
)

data class RegisterRequest(
    val fullName: String,
    val email: String,
    val password: String,
    val phone: String = ""
)

data class AuthResponse(
    val token: String,
    val user: UserProfile
)

data class MeResponse(
    val user: UserProfile
)

data class SettingsResponse(
    val settings: UserProfile
)

data class UserProfile(
    val id: Int = 0,
    val fullName: String = "",
    val email: String = "",
    val phone: String = "",
    val currency: String = "INR",
    val theme: String = "light",
    val pinEnabled: Boolean = false,
    val biometricEnabled: Boolean = false,
    val notificationAccessEnabled: Boolean = false,
    val profilePhoto: String = "",
    val autoLockSeconds: Int = 60
)

data class ForgotPasswordRequest(
    val identifier: String
)

data class ForgotPasswordResponse(
    val ok: Boolean = false,
    val message: String = "",
    val maskedTarget: String = "",
    val demoOtp: String? = null,
    val expiresInSeconds: Int = 600
)

data class VerifyOtpRequest(
    val identifier: String,
    val otp: String
)

data class VerifyOtpResponse(
    val verified: Boolean = false,
    val resetToken: String = "",
    val email: String = ""
)

data class ResetPasswordRequest(
    val resetToken: String,
    val newPassword: String,
    val confirmPassword: String
)

data class DashboardSummary(
    val totalIncome: Double = 0.0,
    val totalExpenses: Double = 0.0,
    val netBalance: Double = 0.0,
    val todayIncome: Double = 0.0,
    val todayExpenses: Double = 0.0,
    val monthlyIncome: Double = 0.0,
    val monthlyExpenses: Double = 0.0,
    val recentTransactions: List<TransactionDto> = emptyList(),
    val monthlyChart: List<MonthlyChartPoint> = emptyList()
)

data class MonthlyChartPoint(
    val month: String = "",
    val label: String = "",
    val income: Double = 0.0,
    val expense: Double = 0.0
)

data class TransactionDto(
    val id: Int = 0,
    val type: String = "debit",
    val amount: Double = 0.0,
    val bankAccountId: Int? = null,
    val bankName: String = "",
    val accountNumberMasked: String = "",
    val categoryId: Int? = null,
    val categoryName: String = "Others",
    val categoryColor: String = "#64748b",
    val transactionDate: String = "",
    val upiReference: String = "",
    val counterparty: String = "",
    val paymentApp: String = "",
    val description: String = "",
    val source: String = "manual",
    val rawNotification: String = ""
)

data class TransactionListResponse(
    val transactions: List<TransactionDto> = emptyList(),
    val totals: TransactionTotals = TransactionTotals()
)

data class TransactionTotals(
    val credit: Double = 0.0,
    val debit: Double = 0.0
)

data class TransactionDetailResponse(
    val transaction: TransactionDto
)

data class CreateTransactionRequest(
    val type: String,
    val amount: Double,
    val bankAccountId: Int? = null,
    val bankName: String = "",
    val accountNumberMasked: String = "",
    val categoryId: Int? = null,
    val transactionDate: String? = null,
    val upiReference: String = "",
    val counterparty: String = "",
    val paymentApp: String = "Manual",
    val description: String = ""
)

data class UpdateTransactionRequest(
    val type: String? = null,
    val amount: Double? = null,
    val categoryId: Int? = null,
    val counterparty: String? = null,
    val upiReference: String? = null,
    val description: String? = null
)

data class CategoryDto(
    val id: Int = 0,
    val name: String = "",
    val icon: String = "tag",
    val color: String = "#64748b",
    val isDefault: Boolean = false,
    val keywords: List<String> = emptyList(),
    val transactionCount: Int = 0,
    val totalAmount: Double = 0.0
)

data class CategoryListResponse(
    val categories: List<CategoryDto> = emptyList()
)

data class CreateCategoryRequest(
    val name: String,
    val color: String = "#6366f1",
    val keywords: String = ""
)

data class BankAccountDto(
    val id: Int = 0,
    val bankName: String = "",
    val accountNumberMasked: String = "",
    val accountType: String = "Savings",
    val trackingEnabled: Boolean = true,
    val transactionCount: Int = 0,
    val totalCredit: Double = 0.0,
    val totalDebit: Double = 0.0
)

data class BankListResponse(
    val banks: List<BankAccountDto> = emptyList()
)

data class BankDetailResponse(
    val bank: BankAccountDto
)

data class BankTransactionsResponse(
    val bank: BankAccountDto,
    val transactions: List<TransactionDto> = emptyList()
)

data class CreateBankRequest(
    val bankName: String,
    val accountNumberMasked: String,
    val accountType: String = "Savings",
    val trackingEnabled: Boolean = true
)

data class TrackingToggleRequest(
    val trackingEnabled: Boolean
)

data class DailyReportResponse(
    val month: String = "",
    val totalIncome: Double = 0.0,
    val totalExpense: Double = 0.0,
    val days: List<DailyPoint> = emptyList()
)

data class DailyPoint(
    val date: String = "",
    val dayOfMonth: Int = 1,
    val income: Double = 0.0,
    val expense: Double = 0.0
)

data class MonthlyReportResponse(
    val year: String = "",
    val totalIncome: Double = 0.0,
    val totalExpense: Double = 0.0,
    val months: List<MonthlyChartPoint> = emptyList()
)

data class CategoryReportResponse(
    val type: String = "debit",
    val grandTotal: Double = 0.0,
    val categories: List<CategoryReportItem> = emptyList()
)

data class CategoryReportItem(
    val categoryId: Int = 0,
    val categoryName: String = "",
    val color: String = "#64748b",
    val transactionCount: Int = 0,
    val totalAmount: Double = 0.0,
    val percentage: Double = 0.0
)

data class NotificationIngestRequest(
    val title: String,
    val body: String,
    val packageName: String,
    val receivedAt: String
)

data class NotificationIngestResponse(
    val processed: Boolean = false,
    val status: String = "",
    val reason: String? = null,
    val transaction: TransactionDto? = null
)

data class ProfileUpdateRequest(
    val fullName: String,
    val phone: String,
    val profilePhoto: String? = null
)

data class PreferencesUpdateRequest(
    val currency: String? = null,
    val theme: String? = null,
    val biometricEnabled: Boolean? = null,
    val notificationAccessEnabled: Boolean? = null,
    val autoLockSeconds: Int? = null
)

data class PinUpdateRequest(
    val enabled: Boolean,
    val pin: String? = null
)

data class PinVerifyRequest(
    val pin: String
)

data class PinVerifyResponse(
    val valid: Boolean = false,
    val attemptsRemaining: Int? = null
)

data class AuthEventDto(
    val id: Int = 0,
    val eventType: String = "",
    val email: String = "",
    val ipAddress: String = "",
    val deviceLabel: String = "",
    val reason: String = "",
    val createdAt: String = ""
)

data class SecuritySummaryDto(
    val totalLogins: Int = 0,
    val failedTotal: Int = 0,
    val failedLast24h: Int = 0,
    val lastLoginAt: String? = null,
    val autoLockSeconds: Int = 60
)

data class SecurityActivityResponse(
    val loginActivity: List<AuthEventDto> = emptyList(),
    val failedAttempts: List<AuthEventDto> = emptyList(),
    val summary: SecuritySummaryDto = SecuritySummaryDto()
)

data class MessageResponse(
    val message: String = "",
    @SerializedName("restoredTransactions") val restoredTransactions: Int = 0
)

data class SyncVersionResponse(
    val version: String = "",
    val count: Int = 0,
    val latestTransaction: LatestTxPreviewDto? = null
)

data class LatestTxPreviewDto(
    val id: Int = 0,
    val type: String = "debit",
    val amount: Double = 0.0,
    val counterparty: String = "",
    val bankName: String = "",
    val categoryName: String = "Others",
    val transactionDate: String = ""
)

data class InsightsResponse(
    val moneyLeaks: MoneyLeaksSummaryDto = MoneyLeaksSummaryDto(),
    val unusualAlerts: List<UnusualAlertDto> = emptyList(),
    val wrapped: WrappedSummaryDto = WrappedSummaryDto()
)

data class MoneyLeaksSummaryDto(
    val totalLeaked: Double = 0.0,
    val annualizedDrain: Double = 0.0,
    val leaks: List<MoneyLeakItemDto> = emptyList()
)

data class MoneyLeakItemDto(
    val name: String = "",
    val categoryName: String = "",
    val categoryColor: String = "#f59e0b",
    val count: Int = 0,
    val avgAmount: Double = 0.0,
    val totalAmount: Double = 0.0,
    val annualizedImpact: Double = 0.0,
    val sharePct: Int = 0
)

data class UnusualAlertDto(
    val id: String = "",
    val severity: String = "medium",
    val title: String = "",
    val message: String = "",
    val ratioLabel: String = "",
    val amount: Double = 0.0
)

data class WrappedSummaryDto(
    val month: String = "",
    val monthLabel: String = "",
    val totalIncome: Double = 0.0,
    val totalExpense: Double = 0.0,
    val netSavings: Double = 0.0,
    val savingsRate: Int = 0,
    val transactionCount: Int = 0,
    val autoTrackedPct: Int = 0,
    val topCategory: WrappedCategoryDto? = null,
    val topMerchant: WrappedMerchantDto? = null,
    val biggestSpend: WrappedBiggestDto? = null,
    val peakDayOfWeek: WrappedPeakDayDto? = null,
    val avgTransactionAmount: Double = 0.0,
    val moneyLeakMonthly: Double = 0.0,
    val topCategories: List<WrappedCategoryDto> = emptyList(),
    val persona: WrappedPersonaDto = WrappedPersonaDto()
)

data class WrappedCategoryDto(
    val name: String = "",
    val color: String = "#10b981",
    val amount: Double = 0.0,
    val count: Int = 0,
    val percentage: Int = 0
)

data class WrappedMerchantDto(
    val name: String = "",
    val amount: Double = 0.0,
    val count: Int = 0
)

data class WrappedBiggestDto(
    val counterparty: String = "",
    val amount: Double = 0.0,
    val categoryName: String = "",
    val date: String = ""
)

data class WrappedPeakDayDto(
    val day: String = "",
    val amount: Double = 0.0,
    val count: Int = 0
)

data class WrappedPersonaDto(
    val title: String = "Balanced Flow",
    val emoji: String = "💎",
    val tagline: String = "",
    val accent: String = "#10b981"
)

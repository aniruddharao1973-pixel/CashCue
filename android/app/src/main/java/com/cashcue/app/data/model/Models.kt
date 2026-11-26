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
    val profilePhoto: String = ""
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
    val notificationAccessEnabled: Boolean? = null
)

data class PinUpdateRequest(
    val enabled: Boolean,
    val pin: String? = null
)

data class PinVerifyRequest(
    val pin: String
)

data class PinVerifyResponse(
    val valid: Boolean = false
)

data class MessageResponse(
    val message: String = "",
    @SerializedName("restoredTransactions") val restoredTransactions: Int = 0
)

package com.cashcue.app.data.model

import com.google.gson.annotations.SerializedName

data class LoginRequest(val email: String, val password: String)

data class RegisterRequest(
    val fullName: String,
    val email: String,
    val password: String,
    val phone: String = ""
)

data class UserProfile(
    val id: Int,
    val fullName: String,
    val email: String,
    val phone: String = "",
    val currency: String = "INR",
    val theme: String = "light",
    val pinEnabled: Boolean = false,
    val biometricEnabled: Boolean = false,
    val notificationAccessEnabled: Boolean = false
)

data class AuthResponse(
    val token: String,
    val user: UserProfile
)

data class MeResponse(val user: UserProfile)
data class SettingsResponse(val settings: UserProfile)

data class MonthlyChartPoint(
    val month: String,
    val label: String,
    val income: Double,
    val expense: Double
)

data class DashboardSummary(
    val totalIncome: Double,
    val totalExpenses: Double,
    val netBalance: Double,
    val todayIncome: Double,
    val todayExpenses: Double,
    val monthlyIncome: Double,
    val monthlyExpenses: Double,
    val recentTransactions: List<TransactionDto> = emptyList(),
    val monthlyChart: List<MonthlyChartPoint> = emptyList()
)

data class TransactionDto(
    val id: Int,
    val type: String,
    val amount: Double,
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
    val transactions: List<TransactionDto> = emptyList()
)

data class TransactionDetailResponse(
    val transaction: TransactionDto
)

data class TransactionRequest(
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

data class BankAccountDto(
    val id: Int,
    val bankName: String,
    val accountNumberMasked: String,
    val accountType: String,
    val trackingEnabled: Boolean,
    val transactionCount: Int = 0,
    val totalCredit: Double = 0.0,
    val totalDebit: Double = 0.0
)

data class BankListResponse(val banks: List<BankAccountDto> = emptyList())
data class BankSingleResponse(val bank: BankAccountDto)

data class BankRequest(
    val bankName: String,
    val accountNumberMasked: String,
    val accountType: String = "Savings",
    val trackingEnabled: Boolean = true
)

data class TrackingToggleRequest(val trackingEnabled: Boolean)

data class CategoryDto(
    val id: Int,
    val name: String,
    val icon: String = "tag",
    val color: String = "#64748b",
    val isDefault: Boolean = false,
    val keywords: List<String> = emptyList(),
    val transactionCount: Int = 0,
    val totalAmount: Double = 0.0
)

data class CategoryListResponse(val categories: List<CategoryDto> = emptyList())
data class CategorySingleResponse(val category: CategoryDto)

data class CategoryRequest(
    val name: String,
    val color: String = "#6366f1",
    val keywords: String = ""
)

data class NotificationIngestRequest(
    val title: String,
    val body: String,
    val packageName: String,
    val receivedAt: String? = null
)

data class NotificationIngestResponse(
    val processed: Boolean,
    val status: String,
    val reason: String? = null,
    val transaction: TransactionDto? = null
)

data class DailyReportDay(
    val date: String,
    val dayOfMonth: Int,
    val income: Double,
    val expense: Double
)

data class DailyReportResponse(
    val month: String,
    val totalIncome: Double,
    val totalExpense: Double,
    val days: List<DailyReportDay> = emptyList()
)

data class MonthlyReportItem(
    val month: String,
    val label: String,
    val income: Double,
    val expense: Double
)

data class MonthlyReportResponse(
    val year: String,
    val totalIncome: Double,
    val totalExpense: Double,
    val months: List<MonthlyReportItem> = emptyList()
)

data class CategoryReportItem(
    val categoryId: Int,
    val categoryName: String,
    val color: String,
    val transactionCount: Int,
    val totalAmount: Double,
    val percentage: Double
)

data class CategoryReportResponse(
    val type: String,
    val grandTotal: Double,
    val categories: List<CategoryReportItem> = emptyList()
)

data class ProfileUpdateRequest(val fullName: String, val phone: String)

data class PreferencesUpdateRequest(
    val currency: String? = null,
    val theme: String? = null,
    val biometricEnabled: Boolean? = null,
    val notificationAccessEnabled: Boolean? = null
)

data class PinUpdateRequest(val enabled: Boolean, val pin: String = "")
data class PinVerifyRequest(val pin: String)
data class PinVerifyResponse(val valid: Boolean)
data class MessageResponse(
    val message: String = "",
    @SerializedName("restoredTransactions") val restoredTransactions: Int = 0
)

package com.cashcue.app.data

import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.asSharedFlow

data class LiveSyncEvent(
    val transactionId: Int? = null,
    val type: String? = null,
    val amount: Double? = null,
    val counterparty: String? = null,
    val bankName: String? = null,
    val showBanner: Boolean = false
)

object LiveSyncBus {
    private val _events = MutableSharedFlow<LiveSyncEvent>(extraBufferCapacity = 24)
    val events = _events.asSharedFlow()

    fun emit(event: LiveSyncEvent) {
        _events.tryEmit(event)
    }
}

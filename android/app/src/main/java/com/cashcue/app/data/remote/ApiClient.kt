package com.cashcue.app.data.remote

import com.cashcue.app.data.local.SessionManager
import okhttp3.OkHttpClient
import okhttp3.logging.HttpLoggingInterceptor
import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory
import java.util.concurrent.TimeUnit

object ApiClient {
    @Volatile
    private var currentBaseUrl: String? = null

    @Volatile
    private var cachedService: ApiService? = null

    fun getService(sessionManager: SessionManager): ApiService {
        val targetUrl = sessionManager.baseUrl
        val existing = cachedService
        if (existing != null && currentBaseUrl == targetUrl) {
            return existing
        }

        synchronized(this) {
            val logger = HttpLoggingInterceptor().apply {
                level = HttpLoggingInterceptor.Level.BASIC
            }

            val client = OkHttpClient.Builder()
                .connectTimeout(15, TimeUnit.SECONDS)
                .readTimeout(20, TimeUnit.SECONDS)
                .addInterceptor { chain ->
                    val token = sessionManager.token
                    val requestBuilder = chain.request().newBuilder()
                    if (!token.isNullOrBlank()) {
                        requestBuilder.addHeader("Authorization", "Bearer $token")
                    }
                    chain.proceed(requestBuilder.build())
                }
                .addInterceptor(logger)
                .build()

            val retrofit = Retrofit.Builder()
                .baseUrl(targetUrl)
                .client(client)
                .addConverterFactory(GsonConverterFactory.create())
                .build()

            val service = retrofit.create(ApiService::class.java)
            currentBaseUrl = targetUrl
            cachedService = service
            return service
        }
    }

    fun reset() {
        cachedService = null
        currentBaseUrl = null
    }
}

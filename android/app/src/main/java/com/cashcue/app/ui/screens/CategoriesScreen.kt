package com.cashcue.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.Category
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.cashcue.app.data.local.SessionManager
import com.cashcue.app.data.model.CategoryDto
import com.cashcue.app.data.model.CreateCategoryRequest
import com.cashcue.app.data.remote.ApiClient
import com.cashcue.app.ui.components.AnimatedProgressBar
import com.cashcue.app.ui.components.ListSkeleton
import com.cashcue.app.ui.components.StatusPill
import com.cashcue.app.ui.components.ToastType
import com.cashcue.app.ui.formatInr
import com.cashcue.app.ui.theme.PrimaryIndigoBright
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CategoriesScreen(
    sessionManager: SessionManager,
    onBack: () -> Unit,
    onShowToast: (String, ToastType) -> Unit = { _, _ -> }
) {
    val scope = rememberCoroutineScope()
    var categories by remember { mutableStateOf<List<CategoryDto>>(emptyList()) }
    var loading by remember { mutableStateOf(true) }
    var showAdd by remember { mutableStateOf(false) }

    fun load() {
        scope.launch {
            loading = true
            try {
                categories = ApiClient.getService(sessionManager).listCategories().categories
            } catch (_: Exception) {
            } finally {
                loading = false
            }
        }
    }

    LaunchedEffect(Unit) { load() }

    val maxAmount = (categories.maxOfOrNull { it.totalAmount } ?: 1.0).coerceAtLeast(1.0)

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Categories", fontWeight = FontWeight.ExtraBold) },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(Icons.Filled.ArrowBack, contentDescription = "Back")
                    }
                }
            )
        },
        floatingActionButton = {
            FloatingActionButton(
                onClick = { showAdd = true },
                shape = RoundedCornerShape(16.dp),
                containerColor = MaterialTheme.colorScheme.primary
            ) {
                Icon(Icons.Filled.Add, contentDescription = "Add Category")
            }
        }
    ) { padding ->
        if (loading) {
            Box(Modifier.fillMaxSize().padding(padding).padding(16.dp)) {
                ListSkeleton(count = 6)
            }
        } else {
            LazyColumn(
                modifier = Modifier.fillMaxSize().padding(padding),
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                items(categories) { cat ->
                    Card(
                        shape = RoundedCornerShape(16.dp),
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                    Box(
                                        modifier = Modifier
                                            .size(38.dp)
                                            .clip(RoundedCornerShape(10.dp))
                                            .background(PrimaryIndigoBright.copy(alpha = 0.14f)),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Icon(Icons.Filled.Category, contentDescription = null, tint = PrimaryIndigoBright, modifier = Modifier.size(18.dp))
                                    }
                                    Column {
                                        Text(cat.name, fontWeight = FontWeight.Bold)
                                        StatusPill(
                                            text = if (cat.isDefault) "Default" else "Custom",
                                            containerColor = MaterialTheme.colorScheme.surfaceVariant,
                                            contentColor = MaterialTheme.colorScheme.onSurfaceVariant
                                        )
                                    }
                                }
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Column(horizontalAlignment = Alignment.End) {
                                        Text(formatInr(cat.totalAmount), fontWeight = FontWeight.Bold)
                                        Text("${cat.transactionCount} txns", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                    }
                                    if (!cat.isDefault) {
                                        IconButton(onClick = {
                                            scope.launch {
                                                try {
                                                    ApiClient.getService(sessionManager).deleteCategory(cat.id)
                                                    onShowToast("Deleted ${cat.name}", ToastType.SUCCESS)
                                                    load()
                                                } catch (e: Exception) {
                                                    onShowToast(e.message ?: "Delete failed", ToastType.ERROR)
                                                }
                                            }
                                        }) {
                                            Icon(Icons.Filled.Delete, contentDescription = "Delete")
                                        }
                                    }
                                }
                            }

                            AnimatedProgressBar(
                                fraction = (cat.totalAmount / maxAmount).toFloat(),
                                color = PrimaryIndigoBright,
                                height = 6.dp
                            )

                            if (cat.keywords.isNotEmpty()) {
                                Text(
                                    "Keywords: ${cat.keywords.take(5).joinToString(", ")}",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                        }
                    }
                }
            }
        }
    }

    if (showAdd) {
        var name by remember { mutableStateOf("") }
        var keywords by remember { mutableStateOf("") }

        AlertDialog(
            onDismissRequest = { showAdd = false },
            title = { Text("New Custom Category", fontWeight = FontWeight.Bold) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(value = name, onValueChange = { name = it }, label = { Text("Category Name") }, singleLine = true, shape = RoundedCornerShape(12.dp))
                    OutlinedTextField(value = keywords, onValueChange = { keywords = it }, label = { Text("Keywords (comma separated)") }, shape = RoundedCornerShape(12.dp))
                }
            },
            confirmButton = {
                Button(onClick = {
                    if (name.isBlank()) return@Button
                    scope.launch {
                        try {
                            ApiClient.getService(sessionManager).createCategory(
                                CreateCategoryRequest(name = name.trim(), keywords = keywords)
                            )
                            showAdd = false
                            onShowToast("Category added", ToastType.SUCCESS)
                            load()
                        } catch (e: Exception) {
                            onShowToast(e.message ?: "Failed to create category", ToastType.ERROR)
                        }
                    }
                }) { Text("Save") }
            },
            dismissButton = {
                TextButton(onClick = { showAdd = false }) { Text("Cancel") }
            }
        )
    }
}

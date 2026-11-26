package com.cashcue.app.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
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
import com.cashcue.app.ui.components.parseHexColor
import com.cashcue.app.ui.formatInr
import kotlinx.coroutines.launch

private val COLOR_OPTIONS = listOf(
    "#10B981",
    "#06B6D4",
    "#3B82F6",
    "#8B5CF6",
    "#F59E0B",
    "#F97316",
    "#EC4899",
    "#EF4444"
)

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
    var showAddSheet by remember { mutableStateOf(false) }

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
                title = { Text("Smart Categories", fontWeight = FontWeight.ExtraBold) },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(Icons.Filled.ArrowBack, contentDescription = "Back")
                    }
                }
            )
        },
        floatingActionButton = {
            FloatingActionButton(
                onClick = { showAddSheet = true },
                shape = RoundedCornerShape(18.dp),
                containerColor = MaterialTheme.colorScheme.primary,
                contentColor = MaterialTheme.colorScheme.onPrimary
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
                items(categories, key = { it.id }) { cat ->
                    val accent = parseHexColor(cat.color, MaterialTheme.colorScheme.primary)
                    Card(
                        shape = RoundedCornerShape(18.dp),
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                    Box(
                                        modifier = Modifier
                                            .size(40.dp)
                                            .clip(RoundedCornerShape(12.dp))
                                            .background(accent.copy(alpha = 0.16f)),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Icon(Icons.Filled.Category, contentDescription = null, tint = accent, modifier = Modifier.size(18.dp))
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
                                        Text(formatInr(cat.totalAmount), fontWeight = FontWeight.ExtraBold)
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
                                color = accent,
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

    if (showAddSheet) {
        var name by remember { mutableStateOf("") }
        var keywords by remember { mutableStateOf("") }
        var selectedColor by remember { mutableStateOf(COLOR_OPTIONS.first()) }
        val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)

        ModalBottomSheet(
            onDismissRequest = { showAddSheet = false },
            sheetState = sheetState,
            containerColor = MaterialTheme.colorScheme.surface
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 20.dp)
                    .padding(bottom = 28.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Text("New Custom Category", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.ExtraBold)
                OutlinedTextField(
                    value = name,
                    onValueChange = { name = it },
                    label = { Text("Category Name") },
                    singleLine = true,
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth()
                )
                Text("Category Color", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                LazyRow(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    items(COLOR_OPTIONS) { hex ->
                        val color = parseHexColor(hex)
                        val selected = selectedColor == hex
                        Box(
                            modifier = Modifier
                                .size(34.dp)
                                .clip(CircleShape)
                                .background(color)
                                .border(
                                    width = if (selected) 3.dp else 0.dp,
                                    color = if (selected) MaterialTheme.colorScheme.onSurface else color,
                                    shape = CircleShape
                                )
                                .clickable { selectedColor = hex }
                        )
                    }
                }
                OutlinedTextField(
                    value = keywords,
                    onValueChange = { keywords = it },
                    label = { Text("Keywords (comma separated)") },
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth()
                )
                Button(
                    onClick = {
                        if (name.isBlank()) return@Button
                        scope.launch {
                            try {
                                ApiClient.getService(sessionManager).createCategory(
                                    CreateCategoryRequest(
                                        name = name.trim(),
                                        color = selectedColor,
                                        keywords = keywords
                                    )
                                )
                                showAddSheet = false
                                onShowToast("Category added", ToastType.SUCCESS)
                                load()
                            } catch (e: Exception) {
                                onShowToast(e.message ?: "Failed to create category", ToastType.ERROR)
                            }
                        }
                    },
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth().height(52.dp)
                ) {
                    Text("Save Category", fontWeight = FontWeight.Bold)
                }
            }
        }
    }
}

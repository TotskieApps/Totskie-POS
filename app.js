
// --- TOTSKIE HYBRID DISCOUNT OVERRIDE ---
document.addEventListener('DOMContentLoaded', () => {
    const discountBtns = document.querySelectorAll('button');
    discountBtns.forEach(btn => {
        if(btn.innerText.toLowerCase().includes('discount')) {
            // Tangtangon ang daang onclick ug i-replace sa modal opener
            btn.onclick = function(e) {
                e.preventDefault();
                e.stopPropagation();
                if(typeof openDiscountModal === 'function') {
                    openDiscountModal();
                } else {
                    alert('Modal function loading...');
                }
            };
        }
    });
});

const defaultStore = {
  name: "TOTSKIE TECH",
  address: "Palompon, Leyte",
  contact: "09123456789",
  startingCash: 1000.00,
  footerMsg: "Thank you, come again! Please check items.",
  enableTax: false,
  enableService: false
};

const defaultCategories = [
  { id: 1, name: "Meals", color: "#3b82f6" },
  { id: 2, name: "Snacks", color: "#8b5cf6" },
  { id: 3, name: "Exotic", color: "#ef4444" }
];

let categories = JSON.parse(localStorage.getItem('totskie_categories')) || defaultCategories;
let storeInfo = JSON.parse(localStorage.getItem('totskie_store')) || defaultStore;
if (storeInfo.startingCash === undefined) storeInfo.startingCash = 1000.00;

const defaultProducts = [
  { id: 1, name: "Horse Egg Special", price: 150, stock: 12, category: "Exotic", color: "#ef4444" },
  { id: 2, name: "Coconut Soup (Ginataang Niyog)", price: 90, stock: 25, category: "Meals", color: "#3b82f6" },
  { id: 3, name: "Chocolate Eggplant", price: 75, stock: 4, category: "Snacks", color: "#8b5cf6" },
  { id: 4, name: "Fried Lemongrass", price: 50, stock: 30, category: "Snacks", color: "#8b5cf6" },
  { id: 5, name: "Spicy Garlic Bits", price: 40, stock: 2, category: "Snacks", color: "#8b5cf6" },
  { id: 6, name: "Dragon Balls Soup", price: 250, stock: 8, category: "Meals", color: "#3b82f6" }
];

let products = JSON.parse(localStorage.getItem('totskie_products')) || defaultProducts;
let salesHistory = JSON.parse(localStorage.getItem('totskie_sales')) || [];
let kitchenOrders = JSON.parse(localStorage.getItem('totskie_kds')) || [];

let cart = [];
let heldOrders = [];
let currentCustomer = "Walk-in Customer";
let currentCategory = 'All';
let rawPriceInput = '0';
let discountPercent = 0;
let cartNote = "";
let selectedPaymentMethod = "Cash";
let lastReceiptText = "";
let confirmCallback = null;

function saveCategoriesToStorage() { localStorage.setItem('totskie_categories', JSON.stringify(categories)); }
function saveProductsToStorage() { localStorage.setItem('totskie_products', JSON.stringify(products)); }
function saveSalesToStorage() { localStorage.setItem('totskie_sales', JSON.stringify(salesHistory)); }
function saveStoreStorage() { localStorage.setItem('totskie_store', JSON.stringify(storeInfo)); }
function saveKdsStorage() { localStorage.setItem('totskie_kds', JSON.stringify(kitchenOrders)); }

function applyStoreInfo() {
  document.getElementById('headerStoreName').innerText = storeInfo.name;
  document.getElementById('pageTitle').innerText = `${storeInfo.name} - POS`;
}
applyStoreInfo();

function renderCategoryTabs() {
  const container = document.getElementById('categoryTabs');
  container.innerHTML = `<button class="category-tab ${currentCategory === 'All' ? 'active' : ''}" onclick="filterCategory('All')">All Items</button>`;
  categories.forEach(cat => {
    const activeClass = currentCategory === cat.name ? 'active' : '';
    container.innerHTML += `<button class="category-tab ${activeClass}" onclick="filterCategory('${cat.name}')">${cat.name}</button>`;
  });
}
renderCategoryTabs();

function showCustomAlert(msg) {
  document.getElementById('customAlertMessage').innerText = msg;
  document.getElementById('customAlertModal').style.display = 'flex';
}
function closeCustomAlert() { document.getElementById('customAlertModal').style.display = 'none'; }

function showCustomConfirm(msg, onConfirm) {
  document.getElementById('customConfirmMessage').innerText = msg;
  confirmCallback = onConfirm;
  document.getElementById('confirmYesBtn').onclick = () => { closeCustomConfirm(true); };
  document.getElementById('customConfirmModal').style.display = 'flex';
}
function closeCustomConfirm(result) {
  document.getElementById('customConfirmModal').style.display = 'none';
  if (result && confirmCallback) confirmCallback();
  confirmCallback = null;
}

function openCustomerModal() {
  document.getElementById('inputCustomerName').value = currentCustomer === "Walk-in Customer" ? "" : currentCustomer;
  document.getElementById('customerModal').style.display = 'flex';
}
function closeCustomerModal() { document.getElementById('customerModal').style.display = 'none'; }
function saveCustomerName() {
  const name = document.getElementById('inputCustomerName').value.trim();
  if (name) {
    currentCustomer = name;
    document.getElementById('customerNameDisplay').innerText = `👤 ${currentCustomer}`;
  }
  closeCustomerModal();
}

function openNoteModal() {
  document.getElementById('inputOrderNote').value = cartNote;
  document.getElementById('noteModal').style.display = 'flex';
}
function closeNoteModal() { document.getElementById('noteModal').style.display = 'none'; }
function saveOrderNote() {
  cartNote = document.getElementById('inputOrderNote').value.trim();
  closeNoteModal();
  showCustomAlert("Order note saved successfully!");
}

function renderProducts(items) {
  const grid = document.getElementById('productGrid');
  grid.innerHTML = '';
  if (items.length === 0) {
    grid.innerHTML = '<div style="grid-column: 1/-1; text-align: center; color: #64748b; font-size: 10px; margin-top: 20px;">No menu items found</div>';
    return;
  }
  items.forEach(p => {
    const card = document.createElement('div');
    card.className = 'product-card';
    const catObj = categories.find(c => c.name === p.category);
    card.style.setProperty('--cat-color', catObj ? catObj.color : '#3b82f6');
    card.onclick = () => addToCart(p.id);

    let stockClass = p.stock <= 5 ? 'product-stock low' : 'product-stock';
    let stockText = p.stock <= 5 ? `⚠️ Low: ${p.stock}` : `Stock: ${p.stock}`;

    card.innerHTML = `
      <div class="product-name">${p.name}</div>
      <div class="product-footer">
        <div class="product-price">₱${p.price.toFixed(2)}</div>
        <div class="${stockClass}">${stockText}</div>
      </div>
    `;
    grid.appendChild(card);
  });
}

function toggleSidebar() {
  const sidebar = document.getElementById('sidebarDrawer');
  sidebar.style.display = sidebar.style.display === 'flex' ? 'none' : 'flex';
}

function setOrderType(btn) {
  document.querySelectorAll('.order-type-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
}

function filterCategory(category) {
  currentCategory = category;
  renderCategoryTabs();
  filterProducts();
}

function filterProducts() {
  const query = document.getElementById('searchBox').value.toLowerCase();
  const filtered = products.filter(p => {
    const matchesCategory = currentCategory === 'All' || p.category === currentCategory;
    const matchesSearch = p.name.toLowerCase().includes(query);
    return matchesCategory && matchesSearch;
  });
  renderProducts(filtered);
}

function addToCart(id) {
  const product = products.find(p => p.id === id);
  if (!product) return;
  if (product.stock <= 0) {
    showCustomAlert("This item is currently out of stock!");
    return;
  }
  const existingItem = cart.find(item => item.id === id);
  if (existingItem) {
    if (existingItem.qty >= product.stock) {
      showCustomAlert("Reached maximum available stock limit!");
      return;
    }
    existingItem.qty += 1;
  } else {
    cart.push({ ...product, qty: 1 });
  }
  updateCart();
}

/* CATEGORY MANAGER LOGIC */
function toggleCategorySection() {
  const sec = document.getElementById('categoryManagerContainer');
  sec.style.display = sec.style.display === 'none' ? 'block' : 'none';
  if (sec.style.display === 'block') renderCategoryList();
}

function renderCategoryList() {
  const container = document.getElementById('categoryListContainer');
  container.innerHTML = '';
  categories.forEach((cat, index) => {
    const div = document.createElement('div');
    div.style.cssText = "display: flex; justify-content: space-between; align-items: center; background: #1e293b; padding: 4px 6px; border-radius: 4px; font-size: 10px;";
    div.innerHTML = `
      <span style="color: #fff; font-weight: bold;">${cat.name}</span>
      <div style="display: flex; gap: 4px;">
        <button style="background: #334155; color: #38bdf8; border: none; padding: 2px 4px; border-radius: 2px; font-size: 8px; cursor: pointer;" onclick="renameCategory(${index})">Edit</button>
        <button style="background: #7f1d1d; color: #fca5a5; border: none; padding: 2px 4px; border-radius: 2px; font-size: 8px; cursor: pointer;" onclick="deleteCategory(${index})">Del</button>
      </div>
    `;
    container.appendChild(div);
  });
}

function addNewCategory() {
  const name = document.getElementById('newCategoryInput').value.trim();
  if (!name) { showCustomAlert("Please enter a category name."); return; }
  if (categories.some(c => c.name.toLowerCase() === name.toLowerCase())) { showCustomAlert("Category already exists!"); return; }
  
  const colors = ["#3b82f6", "#8b5cf6", "#ef4444", "#22c55e", "#f59e0b", "#ec4899", "#14b8a6"];
  const randomColor = colors[Math.floor(Math.random() * colors.length)];

  categories.push({ id: Date.now(), name, color: randomColor });
  saveCategoriesToStorage();
  document.getElementById('newCategoryInput').value = '';
  renderCategoryList();
  renderCategoryTabs();
  populateCategorySelect();
}

function renameCategory(index) {
  const oldName = categories[index].name;
  const newName = prompt("Enter new category name:", oldName);
  if (newName && newName.trim() !== "") {
    const trimmed = newName.trim();
    categories[index].name = trimmed;
    products.forEach(p => { if (p.category === oldName) p.category = trimmed; });
    if (currentCategory === oldName) currentCategory = trimmed;
    saveCategoriesToStorage();
    saveProductsToStorage();
    renderCategoryList();
    renderCategoryTabs();
    populateCategorySelect();
    filterProducts();
  }
}

function deleteCategory(index) {
  showCustomConfirm("Delete this category? Items under this will revert to 'All Items'.", () => {
    categories.splice(index, 1);
    saveCategoriesToStorage();
    renderCategoryList();
    renderCategoryTabs();
    populateCategorySelect();
    filterProducts();
  });
}

function populateCategorySelect() {
  const select = document.getElementById('inputItemCategory');
  select.innerHTML = '';
  categories.forEach(c => {
    select.innerHTML += `<option value="${c.name}">${c.name}</option>`;
  });
}

function openZReportModal() {
  let cashSales = 0, gcashSales = 0, voidedTotal = 0;
  salesHistory.forEach(s => {
    if (s.isVoided) {
      voidedTotal += s.total;
    } else {
      if (s.paymentMethod === 'GCash') gcashSales += s.total;
      else cashSales += s.total;
    }
  });
  let startingFloat = storeInfo.startingCash || 1000.00;
  let expectedCash = startingFloat + cashSales;

  document.getElementById('zStartingCashDisplay').innerText = `₱${startingFloat.toFixed(2)}`;
  document.getElementById('zCashSales').innerText = `₱${cashSales.toFixed(2)}`;
  document.getElementById('zGcashSales').innerText = `₱${gcashSales.toFixed(2)}`;
  document.getElementById('zVoidedSales').innerText = `₱${voidedTotal.toFixed(2)}`;
  document.getElementById('zExpectedCash').innerText = `₱${expectedCash.toFixed(2)}`;
  document.getElementById('zReportModal').style.display = 'flex';
}
function closeZReportModal() { document.getElementById('zReportModal').style.display = 'none'; }

function exportSalesCsv() {
  if (salesHistory.length === 0) { showCustomAlert("No sales history available to export!"); return; }
  let csvContent = "data:text/csv;charset=utf-8,TransactionID,Customer,ItemsCount,TotalAmount,PaymentMethod,Status,Time\n";
  salesHistory.forEach(s => {
    csvContent += `${s.id},"${s.customer}",${s.itemsCount},${s.total},${s.paymentMethod || 'Cash'},${s.isVoided ? 'VOIDED' : 'ACTIVE'},"${s.time}"\n`;
  });
  triggerFileDownload(csvContent, "totskie_sales_report.csv");
}

function exportInventoryCsv() {
  if (products.length === 0) { showCustomAlert("No inventory items available to export!"); return; }
  let csvContent = "data:text/csv;charset=utf-8,ID,ItemName,Category,Price,Stock\n";
  products.forEach(p => {
    csvContent += `${p.id},"${p.name}",${p.category},${p.price},${p.stock}\n`;
  });
  triggerFileDownload(csvContent, "totskie_inventory.csv");
}

function triggerFileDownload(content, filename) {
  const encodedUri = encodeURI(content);
  const link = document.createElement("a");
  link.setAttribute("href", encodedUri);
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function openKdsModal() { renderKdsOrders(); document.getElementById('kdsModal').style.display = 'flex'; }
function closeKdsModal() { document.getElementById('kdsModal').style.display = 'none'; }
function renderKdsOrders() {
  const container = document.getElementById('kdsContainer');
  container.innerHTML = '';
  if (kitchenOrders.length === 0) {
    container.innerHTML = '<div class="cart-empty" style="grid-column: 1/-1;">No active kitchen orders</div>';
    return;
  }
  kitchenOrders.forEach((order, index) => {
    const card = document.createElement('div');
    card.className = `kds-card ${order.status}`;
    let itemsHtml = '';
    order.items.forEach(i => { itemsHtml += `<div style="font-size: 10px; color: #f8fafc;">• ${i.name} <strong>x${i.qty}</strong></div>`; });
    card.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #334155; padding-bottom: 4px;">
        <span style="font-weight: bold; color: #38bdf8; font-size: 11px;">${order.customer}</span>
        <span style="font-size: 8px; color: #94a3b8;">${order.time}</span>
      </div>
      <div style="display: flex; flex-direction: column; gap: 2px;">${itemsHtml}</div>
      ${order.note ? `<div style="font-size: 9px; color: #f59e0b; background: #1e293b; padding: 3px; border-radius: 3px;">Note: ${order.note}</div>` : ''}
      <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 4px;">
        <span style="font-size: 9px; font-weight: bold; color: ${order.status === 'pending' ? '#f59e0b' : '#22c55e'};">${order.status.toUpperCase()}</span>
        <button class="modal-btn" style="padding: 3px 6px; font-size: 8px; background: ${order.status === 'pending' ? '#22c55e' : '#334155'}; color: ${order.status === 'pending' ? '#0f172a' : '#fff'};" onclick="toggleKdsStatus(${index})">${order.status === 'pending' ? 'Mark Ready' : 'Clear Order'}</button>
      </div>
    `;
    container.appendChild(card);
  });
}
function toggleKdsStatus(index) {
  if (kitchenOrders[index].status === 'pending') kitchenOrders[index].status = 'ready';
  else kitchenOrders.splice(index, 1);
  saveKdsStorage(); renderKdsOrders();
}

function openPaymentModal() {
  if (cart.length === 0) { showCustomAlert("Please add items to cart before checkout."); return; }
  let subtotal = cart.reduce((sum, item) => sum + (item.price * item.qty), 0);
  let discAmount = (subtotal * discountPercent) / 100;
  let taxableBase = subtotal - discAmount;
  let taxAmount = storeInfo.enableTax ? taxableBase * 0.12 : 0;
  let serviceAmount = storeInfo.enableService ? taxableBase * 0.05 : 0;
  let grandTotal = taxableBase + taxAmount + serviceAmount;

  document.getElementById('payModalTotal').innerText = `₱${grandTotal.toFixed(2)}`;
  document.getElementById('cashTenderedInput').value = '';
  document.getElementById('changeDisplay').innerText = '₱0.00';

  let qrText = `GCash Pay to ${storeInfo.contact} Amount PHP ${grandTotal.toFixed(2)}`;
  let qrApiUrl = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(qrText)}`;
  
  document.getElementById('gcashQrImage').src = qrApiUrl;
  document.getElementById('qrStoreLabel').innerText = storeInfo.name;
  document.getElementById('qrContactLabel').innerText = storeInfo.contact;
  switchPaymentMethod('Cash');
  document.getElementById('paymentModal').style.display = 'flex';
}
function closePaymentModal() { document.getElementById('paymentModal').style.display = 'none'; }
function switchPaymentMethod(method) {
  selectedPaymentMethod = method;
  if (method === 'Cash') {
    document.getElementById('tabCash').classList.add('active');
    document.getElementById('tabGcash').classList.remove('active');
    document.getElementById('cashPaymentSection').style.display = 'block';
    document.getElementById('gcashPaymentSection').style.display = 'none';
  } else {
    document.getElementById('tabGcash').classList.add('active');
    document.getElementById('tabCash').classList.remove('active');
    document.getElementById('cashPaymentSection').style.display = 'none';
    document.getElementById('gcashPaymentSection').style.display = 'block';
  }
}
function calculateChange() {
  let subtotal = cart.reduce((sum, item) => sum + (item.price * item.qty), 0);
  let discAmount = (subtotal * discountPercent) / 100;
  let taxableBase = subtotal - discAmount;
  let taxAmount = storeInfo.enableTax ? taxableBase * 0.12 : 0;
  let serviceAmount = storeInfo.enableService ? taxableBase * 0.05 : 0;
  let grandTotal = taxableBase + taxAmount + serviceAmount;
  let tendered = parseFloat(document.getElementById('cashTenderedInput').value) || 0;
  let change = tendered - grandTotal;
  const changeDisplay = document.getElementById('changeDisplay');
  if (change >= 0) { changeDisplay.innerText = `₱${change.toFixed(2)}`; changeDisplay.style.color = '#22c55e'; }
  else { changeDisplay.innerText = `Insufficient cash by ₱${Math.abs(change).toFixed(2)}`; changeDisplay.style.color = '#ef4444'; }
}
function confirmAndProcessPayment() {
  let subtotal = cart.reduce((sum, item) => sum + (item.price * item.qty), 0);
  let discAmount = (subtotal * discountPercent) / 100;
  let taxableBase = subtotal - discAmount;
  let taxAmount = storeInfo.enableTax ? taxableBase * 0.12 : 0;
  let serviceAmount = storeInfo.enableService ? taxableBase * 0.05 : 0;
  let grandTotal = taxableBase + taxAmount + serviceAmount;
  if (selectedPaymentMethod === 'Cash') {
    let tendered = parseFloat(document.getElementById('cashTenderedInput').value) || 0;
    if (tendered < grandTotal) { showCustomAlert("Cash tendered is less than the total amount due!"); return; }
  }
  closePaymentModal();
  processPaymentFinal(grandTotal);
}

function openSettingsModal() {
  document.getElementById('settingStoreName').value = storeInfo.name;
  document.getElementById('settingStoreAddress').value = storeInfo.address;
  document.getElementById('settingStoreContact').value = storeInfo.contact;
  document.getElementById('settingStartingCash').value = storeInfo.startingCash || 1000.00;
  document.getElementById('settingFooterMessage').value = storeInfo.footerMsg || "Thank you, come again!";
  document.getElementById('settingEnableTax').checked = storeInfo.enableTax;
  document.getElementById('settingEnableService').checked = storeInfo.enableService;
  document.getElementById('settingsModal').style.display = 'flex';
}
function closeSettingsModal() { document.getElementById('settingsModal').style.display = 'none'; }
function saveStoreSettings() {
  const startingCashVal = parseFloat(document.getElementById('settingStartingCash').value);
  storeInfo.name = document.getElementById('settingStoreName').value.trim() || "TOTSKIE POS";
  storeInfo.address = document.getElementById('settingStoreAddress').value.trim() || "";
  storeInfo.contact = document.getElementById('settingStoreContact').value.trim() || "";
  storeInfo.startingCash = isNaN(startingCashVal) ? 1000.00 : startingCashVal;
  storeInfo.footerMsg = document.getElementById('settingFooterMessage').value.trim() || "Thank you, come again!";
  storeInfo.enableTax = document.getElementById('settingEnableTax').checked;
  storeInfo.enableService = document.getElementById('settingEnableService').checked;
  saveStoreStorage(); applyStoreInfo(); closeSettingsModal(); updateCart();
  showCustomAlert("Store settings and starting cash float saved successfully!");
}

function openSalesHistoryModal() { renderSalesHistoryTable(); document.getElementById('salesHistoryModal').style.display = 'flex'; }
function closeSalesHistoryModal() { document.getElementById('salesHistoryModal').style.display = 'none'; }
function renderSalesHistoryTable() {
  const tbody = document.getElementById('salesHistoryTableBody');
  tbody.innerHTML = '';
  let totalRevenue = 0;
  if (salesHistory.length === 0) {
    tbody.innerHTML = '<tr><td colspan="3" style="text-align: center; color: #64748b;">No transactions recorded today</td></tr>';
    document.getElementById('totalRevenueDisplay').innerText = '₱0.00';
    return;
  }
  salesHistory.forEach((sale, index) => {
    if (!sale.isVoided) totalRevenue += sale.total;
    const tr = document.createElement('tr');
    let statusStyle = sale.isVoided ? 'text-decoration: line-through; color: #ef4444;' : 'color: #22c55e; font-weight: bold;';
    tr.innerHTML = `
      <td><div style="font-weight: bold; color: #38bdf8;">${sale.customer} (${sale.paymentMethod || 'Cash'})</div><div style="font-size: 8px; color: #94a3b8;">${sale.time}</div></td>
      <td style="${statusStyle}">₱${sale.total.toFixed(2)}${sale.isVoided ? ' (VOID)' : ''}</td>
      <td>${sale.isVoided ? '<span style="font-size: 8px; color: #ef4444;">Voided</span>' : `<button style="background: #7f1d1d; color: #fca5a5; border: none; padding: 2px 5px; border-radius: 3px; font-size: 8px; cursor: pointer;" onclick="promptVoidTransaction(${index})">Void</button>`}</td>
    `;
    tbody.appendChild(tr);
  });
  document.getElementById('totalRevenueDisplay').innerText = `₱${totalRevenue.toFixed(2)}`;
}

function promptVoidTransaction(index) {
  showCustomConfirm("Are you sure you want to void this transaction? Stock will be restored and revenue adjusted.", () => {
    let sale = salesHistory[index];
    sale.isVoided = true;
    sale.items.forEach(item => {
      if (!item.isCustom) {
        let p = products.find(prod => prod.id === item.id);
        if (p) p.stock += item.qty;
      }
    });
    saveProductsToStorage(); saveSalesToStorage(); renderSalesHistoryTable(); renderProducts(products);
    showCustomAlert("Transaction voided successfully and inventory stock restored.");
  });
}

function clearSalesHistory() {
  showCustomConfirm("Are you sure you want to reset all sales history?", () => {
    salesHistory = []; saveSalesToStorage(); renderSalesHistoryTable();
    showCustomAlert("Sales history reset successfully.");
  });
}

function openItemManagerModal() {
  populateCategorySelect();
  renderManagerTable();
  cancelProductForm();
  document.getElementById('itemManagerModal').style.display = 'flex';
}
function closeItemManagerModal() { document.getElementById('itemManagerModal').style.display = 'none'; filterProducts(); }
function renderManagerTable() {
  const tbody = document.getElementById('managerTableBody');
  tbody.innerHTML = '';
  products.forEach(p => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td style="font-weight: bold; color: #f8fafc;">${p.name}</td>
      <td>${p.category}</td>
      <td style="color: #22c55e;">₱${p.price.toFixed(2)}</td>
      <td style="${p.stock <= 5 ? 'color:#ef4444; font-weight:bold;' : ''}">${p.stock}</td>
      <td>
        <button style="background: #334155; color: #38bdf8; border: none; padding: 2px 5px; border-radius: 3px; font-size: 8px; cursor: pointer;" onclick="editProduct(${p.id})">Edit</button>
        <button style="background: #7f1d1d; color: #fca5a5; border: none; padding: 2px 5px; border-radius: 3px; font-size: 8px; cursor: pointer;" onclick="promptDeleteProduct(${p.id})">Del</button>
      </td>
    `;
    tbody.appendChild(tr);
  });
}
function openAddProductForm() {
  populateCategorySelect();
  document.getElementById('formTitle').innerText = "Add New Product";
  document.getElementById('editProductId').value = '';
  document.getElementById('inputItemName').value = '';
  document.getElementById('inputItemPrice').value = '';
  document.getElementById('inputItemStock').value = '10';
  document.getElementById('productFormContainer').style.display = 'block';
}
function cancelProductForm() { document.getElementById('productFormContainer').style.display = 'none'; }
function editProduct(id) {
  const p = products.find(item => item.id === id);
  if (!p) return;
  populateCategorySelect();
  document.getElementById('formTitle').innerText = "Edit Product";
  document.getElementById('editProductId').value = p.id;
  document.getElementById('inputItemName').value = p.name;
  document.getElementById('inputItemPrice').value = p.price;
  document.getElementById('inputItemStock').value = p.stock;
  document.getElementById('inputItemCategory').value = p.category;
  document.getElementById('productFormContainer').style.display = 'block';
}
function saveProductData() {
  const editId = document.getElementById('editProductId').value;
  const name = document.getElementById('inputItemName').value.trim();
  const price = parseFloat(document.getElementById('inputItemPrice').value);
  const stock = parseInt(document.getElementById('inputItemStock').value);
  const category = document.getElementById('inputItemCategory').value;
  if (!name || isNaN(price) || price <= 0 || isNaN(stock)) { showCustomAlert("Please enter valid product details."); return; }

  if (editId) {
    const p = products.find(item => item.id == editId);
    if (p) { p.name = name; p.price = price; p.stock = stock; p.category = category; }
  } else {
    products.push({ id: Date.now(), name, price, stock, category });
  }
  saveProductsToStorage(); renderManagerTable(); cancelProductForm();
}
function promptDeleteProduct(id) {
  showCustomConfirm("Are you sure you want to delete this product?", () => {
    products = products.filter(item => item.id !== id);
    saveProductsToStorage(); renderManagerTable();
  });
}

function holdCurrentOrder() {
  if (cart.length === 0) { showCustomAlert("Cart is empty!"); return; }
  heldOrders.push({
    id: Date.now(), customer: currentCustomer, items: [...cart], note: cartNote, discount: discountPercent,
    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  });
  document.getElementById('heldCount').innerText = heldOrders.length;
  showCustomAlert(`Ticket saved for ${currentCustomer}!`);
  clearCart();
}
function openHeldOrdersModal() {
  const container = document.getElementById('heldOrdersList');
  container.innerHTML = '';
  if (heldOrders.length === 0) {
    container.innerHTML = '<div class="cart-empty">No held orders found</div>';
    document.getElementById('heldModal').style.display = 'flex';
    return;
  }
  heldOrders.forEach((order, index) => {
    const div = document.createElement('div');
    div.style.cssText = "background: #0f172a; border: 1px solid #334155; padding: 8px; border-radius: 4px; display: flex; justify-content: space-between; align-items: center;";
    div.innerHTML = `
      <div><div style="font-weight: bold; color: #38bdf8;">${order.customer} (${order.time})</div><div style="font-size: 9px; color: #94a3b8;">${order.items.length} items</div></div>
      <button style="background: #22c55e; color: #0f172a; border: none; padding: 4px 8px; border-radius: 4px; font-weight: bold; cursor: pointer; font-size: 9px;" onclick="restoreHeldOrder(${index})">Resume</button>
    `;
    container.appendChild(div);
  });
  document.getElementById('heldModal').style.display = 'flex';
}
function restoreHeldOrder(index) {
  const order = heldOrders[index];
  cart = order.items; currentCustomer = order.customer; cartNote = order.note; discountPercent = order.discount;
  document.getElementById('customerNameDisplay').innerText = `👤 ${currentCustomer}`;
  heldOrders.splice(index, 1);
  document.getElementById('heldCount').innerText = heldOrders.length;
  closeHeldOrdersModal(); updateCart();
}
function closeHeldOrdersModal() { document.getElementById('heldModal').style.display = 'none'; }

function openCustomModal() { rawPriceInput = '0'; document.getElementById('customName').value = ''; updateNumpadDisplay(); document.getElementById('customModal').style.display = 'flex'; }
function closeCustomModal() { document.getElementById('customModal').style.display = 'none'; }
function pressNumpad(val) { if (rawPriceInput === '0') rawPriceInput = val; else if (rawPriceInput.length < 7) rawPriceInput += val; updateNumpadDisplay(); }
function clearNumpad() { rawPriceInput = '0'; updateNumpadDisplay(); }
function backspaceNumpad() { rawPriceInput = rawPriceInput.slice(0, -1); if (rawPriceInput === '') rawPriceInput = '0'; updateNumpadDisplay(); }
function updateNumpadDisplay() { document.getElementById('numpadDisplay').innerText = `₱${(parseFloat(rawPriceInput) || 0).toFixed(2)}`; }
function addCustomItemToCart() {
  const name = document.getElementById('customName').value.trim() || "Custom Item";
  const price = parseFloat(rawPriceInput) || 0;
  if (price <= 0) { showCustomAlert("Please enter a valid price."); return; }
  cart.push({ id: "custom_" + Date.now(), name, price, qty: 1, isCustom: true });
  updateCart(); closeCustomModal();
}

function applyDiscount() { if (cart.length === 0) { showCustomAlert("Add items first!"); return; } discountPercent = discountPercent === 0 ? 10 : 0; updateCart(); }
function changeQty(id, change) {
  const item = cart.find(i => i.id === id);
  if (!item) return;
  if (!item.isCustom) {
    const prod = products.find(p => p.id === id);
    if (prod && change > 0 && item.qty >= prod.stock) { showCustomAlert("Stock limit reached!"); return; }
  }
  item.qty += change;
  if (item.qty <= 0) cart = cart.filter(i => i.id !== id);
  updateCart();
}
function clearCart() { cart = []; discountPercent = 0; cartNote = ""; currentCustomer = "Walk-in Customer"; document.getElementById('customerNameDisplay').innerText = `👤 ${currentCustomer}`; updateCart(); }

function updateCart() {
  const container = document.getElementById('cartItems');
  container.innerHTML = '';
  if (cart.length === 0) {
    container.innerHTML = '<div class="cart-empty">No items added yet</div>';
    document.getElementById('cartCount').innerText = '0 items';
    document.getElementById('subtotalText').innerText = '₱0.00';
    document.getElementById('totalText').innerText = '₱0.00';
    document.getElementById('discountRow').style.display = 'none';
    document.getElementById('taxRow').style.display = 'none';
    return;
  }
  let totalItems = 0, subtotal = 0;
  cart.forEach(item => {
    totalItems += item.qty;
    subtotal += item.price * item.qty;
    const div = document.createElement('div');
    div.className = 'cart-item';
    div.innerHTML = `
      <div class="cart-item-info"><div class="cart-item-name">${item.name}</div><div class="cart-item-price">₱${(item.price * item.qty).toFixed(2)}</div></div>
      <div class="cart-item-controls">
        <button class="qty-btn" onclick="changeQty('${item.id}', -1)">-</button>
        <span class="item-qty">${item.qty}</span>
        <button class="qty-btn" onclick="changeQty('${item.id}', 1)">+</button>
      </div>
    `;
    container.appendChild(div);
  });

  let discAmount = (subtotal * discountPercent) / 100;
  let taxableBase = subtotal - discAmount;
  let taxAmount = storeInfo.enableTax ? taxableBase * 0.12 : 0;
  let serviceAmount = storeInfo.enableService ? taxableBase * 0.05 : 0;
  let grandTotal = taxableBase + taxAmount + serviceAmount;

  if (discountPercent > 0) {
    document.getElementById('discountRow').style.display = 'flex';
    document.getElementById('discountText').innerText = `-₱${discAmount.toFixed(2)}`;
  } else { document.getElementById('discountRow').style.display = 'none'; }

  if (storeInfo.enableTax || storeInfo.enableService) {
    document.getElementById('taxRow').style.display = 'flex';
    let labels = [];
    if (storeInfo.enableTax) labels.push("VAT (12%)");
    if (storeInfo.enableService) labels.push("SrvC (5%)");
    document.getElementById('taxLabel').innerText = labels.join(" + ");
    document.getElementById('taxText').innerText = `₱${(taxAmount + serviceAmount).toFixed(2)}`;
  } else { document.getElementById('taxRow').style.display = 'none'; }

  document.getElementById('cartCount').innerText = `${totalItems} items`;
  document.getElementById('subtotalText').innerText = `₱${subtotal.toFixed(2)}`;
  document.getElementById('totalText').innerText = `₱${grandTotal.toFixed(2)}`;
}

function processPaymentFinal(grandTotal) {
  cart.forEach(item => {
    if (!item.isCustom) {
      const p = products.find(prod => prod.id === item.id);
      if (p) p.stock = Math.max(0, p.stock - item.qty);
    }
  });
  saveProductsToStorage(); renderProducts(products);

  let totalItemsCount = cart.reduce((sum, item) => sum + item.qty, 0);

  kitchenOrders.unshift({
    id: Date.now(), customer: currentCustomer, items: [...cart], note: cartNote, status: 'pending',
    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  });
  saveKdsStorage();

  salesHistory.unshift({
    id: Date.now(), customer: currentCustomer, items: [...cart], itemsCount: totalItemsCount,
    total: grandTotal, paymentMethod: selectedPaymentMethod, isVoided: false,
    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  });
  saveSalesToStorage();

  document.getElementById('receiptStoreHeader').innerText = storeInfo.name;
  document.getElementById('receiptStoreSub').innerText = `${storeInfo.address} | Tel: ${storeInfo.contact}`;
  document.getElementById('receiptPaymentDetails').innerText = `Payment Method: ${selectedPaymentMethod}`;
  document.getElementById('receiptFooterMessage').innerText = storeInfo.footerMsg || "Thank you, come again!";
  
  let randomBarcode = "*" + Math.floor(1000 + Math.random() * 9000) + "-" + Math.floor(1000 + Math.random() * 9000) + "-" + Math.floor(1000 + Math.random() * 9000) + "*";
  document.getElementById('receiptBarcode').innerText = randomBarcode;

  const receiptBody = document.getElementById('receiptBody');
  receiptBody.innerHTML = '';
  const activeOrderType = document.querySelector('.order-type-btn.active').innerText;
  
  const custRow = document.createElement('div');
  custRow.style.cssText = "margin-bottom: 4px; font-weight: bold; color: #000;";
  custRow.innerText = `Customer: ${currentCustomer} (${activeOrderType})`;
  receiptBody.appendChild(custRow);

  let textLines = [];
  textLines.push(`=== ${storeInfo.name} ===`);
  textLines.push(`${storeInfo.address} | Tel: ${storeInfo.contact}`);
  textLines.push(`Customer: ${currentCustomer} (${activeOrderType})`);
  textLines.push(`--------------------------------`);

  cart.forEach(item => {
    const row = document.createElement('div');
    row.style.display = 'flex'; row.style.justifyContent = 'space-between';
    row.innerHTML = `<span>${item.name} x${item.qty}</span><span>₱${(item.price * item.qty).toFixed(2)}</span>`;
    receiptBody.appendChild(row);
    textLines.push(`${item.name} x${item.qty} - ₱${(item.price * item.qty).toFixed(2)}`);
  });

  if (storeInfo.enableTax) {
    let subtotal = cart.reduce((sum, i) => sum + (i.price * i.qty), 0);
    let taxable = subtotal - ((subtotal * discountPercent) / 100);
    let tax = taxable * 0.12;
    const taxRow = document.createElement('div');
    taxRow.style.cssText = "display: flex; justify-content: space-between; color: #444; font-size: 9px;";
    taxRow.innerHTML = `<span>VAT (12%) Included</span><span>₱${tax.toFixed(2)}</span>`;
    receiptBody.appendChild(taxRow);
    textLines.push(`VAT (12%): ₱${tax.toFixed(2)}`);
  }

  if (cartNote) {
    const noteRow = document.createElement('div');
    noteRow.style.cssText = "font-size: 9px; color: #555; margin-top: 4px;";
    noteRow.innerText = `Note: ${cartNote}`;
    receiptBody.appendChild(noteRow);
    textLines.push(`Note: ${cartNote}`);
  }

  textLines.push(`--------------------------------`);
  textLines.push(`TOTAL PAID: ₱${grandTotal.toFixed(2)} (${selectedPaymentMethod})`);
  textLines.push(`${storeInfo.footerMsg || 'Thank you, come again!'}`);

  lastReceiptText = textLines.join("\n");

  document.getElementById('receiptTotal').innerText = `₱${grandTotal.toFixed(2)}`;
  document.getElementById('receiptModal').style.display = 'flex';
}

function copyReceiptToClipboard() {
  navigator.clipboard.writeText(lastReceiptText).then(() => {
    showCustomAlert("Receipt copied to clipboard! Ready to paste into Messenger or SMS.");
  }).catch(err => { showCustomAlert("Failed to copy receipt to clipboard."); });
}

function printReceipt() { window.print(); }
function closeModal() { document.getElementById('receiptModal').style.display = 'none'; clearCart(); }

renderProducts(products);
updateCart();

/* ==========================================
   SHIFT MANAGEMENT & Z-REPORT LOGIC
   ========================================== */
let currentShift = JSON.parse(localStorage.getItem('totskie_current_shift')) || {
    active: false,
    startingCash: 0,
    startTime: null
};

// Check Shift Status On Page Load
window.addEventListener('DOMContentLoaded', () => {
    checkShiftStatus();
});

function checkShiftStatus() {
    if (!currentShift.active) {
        openOpenShiftModal();
    }
}

function openOpenShiftModal() {
    let modal = document.getElementById('openShiftModal');
    if (!modal) {
        const modalHtml = `
        <div class="modal-overlay" id="openShiftModal" style="z-index: 999999 !important;">
            <div class="modal-content" style="width: 300px; text-align: center; z-index: 1000000 !important;">
                <h3 style="margin-top:0; color:#38bdf8;">☀️ Open Shift</h3>
                <p style="font-size: 12px; color: #cbd5e1;">Enter Starting Cash Float for Cash Drawer:</p>
                <input type="number" id="startingCashInput" value="1000" style="width: 90%; padding: 8px; font-size: 16px; text-align: center; margin-bottom: 15px; border-radius: 6px; border: 1px solid #475569; background: #0f172a; color: #fff;">
                <button class="modal-btn" style="width: 100%; background: #22c55e; color: #0f172a; font-weight: bold; padding: 10px;" onclick="confirmStartShift()">Start Shift</button>
            </div>
        </div>`;
        document.body.insertAdjacentHTML('beforeend', modalHtml);
        modal = document.getElementById('openShiftModal');
    }
    modal.style.display = 'flex';
}

function confirmStartShift() {
    let amount = parseFloat(document.getElementById('startingCashInput').value) || 0;
    currentShift = {
        active: true,
        startingCash: amount,
        startTime: new Date().toLocaleString()
    };
    localStorage.setItem('totskie_current_shift', JSON.stringify(currentShift));
    document.getElementById('openShiftModal').style.display = 'none';
    showCustomAlert("Shift Started with Starting Cash: ₱" + amount.toFixed(2));
}

// Override / Enhance openZReportModal
const originalOpenZReportModal = window.openZReportModal;
window.openZReportModal = function() {
    if (!currentShift.active) {
        openOpenShiftModal();
        return;
    }
    
    // Get sales history for current shift total calculation
    let sales = JSON.parse(localStorage.getItem('totskie_sales_history')) || [];
    let cashSales = sales.reduce((sum, item) => item.paymentMethod === 'Cash' ? sum + item.total : sum, 0);
    let totalSales = sales.reduce((sum, item) => sum + item.total, 0);
    let expectedDrawer = currentShift.startingCash + cashSales;

    let modalContent = document.querySelector('#zReportModal .modal-content');
    if (modalContent) {
        modalContent.innerHTML = `
            <h3 style="margin-top:0; text-align:center; color:#38bdf8;">💵 Shift Z-Report</h3>
            <div style="font-size: 11px; color:#94a3b8; margin-bottom: 10px;">Shift Started: ${currentShift.startTime}</div>
            
            <div style="background:#0f172a; padding:10px; border-radius:6px; font-size:12px; line-height:1.8; margin-bottom:12px;">
                <div style="display:flex; justify-content:space-between;"><span>Starting Cash:</span> <b>₱${currentShift.startingCash.toFixed(2)}</b></div>
                <div style="display:flex; justify-content:space-between;"><span>Cash Sales:</span> <b>₱${cashSales.toFixed(2)}</b></div>
                <div style="display:flex; justify-content:space-between; color:#22c55e; border-top:1px solid #334155; padding-top:4px;"><span>Expected Cash Drawer:</span> <b>₱${expectedDrawer.toFixed(2)}</b></div>
                <div style="display:flex; justify-content:space-between; margin-top:4px;"><span>Total Shift Sales:</span> <b>₱${totalSales.toFixed(2)}</b></div>
            </div>

            <button class="modal-btn" style="background: #ef4444; color: #fff; width:100%; margin-bottom:6px; padding:8px;" onclick="closeAndResetShift()">Close Shift & Reset Drawer</button>
            <button class="modal-btn" style="background: #334155; color: #fff; width:100%; padding:6px;" onclick="closeZReportModal()">Close View</button>
        `;
    }

    let zModal = document.getElementById('zReportModal');
    if (zModal) zModal.style.display = 'flex';
};

function closeAndResetShift() {
    if (confirm("Are you sure you want to close this shift and start a new one?")) {
        currentShift = { active: false, startingCash: 0, startTime: null };
        localStorage.removeItem('totskie_current_shift');
        closeZReportModal();
        showCustomAlert("Shift Closed Successfully!");
        setTimeout(() => { openOpenShiftModal(); }, 500);
    }
}

/* ==========================================
   BARCODE SCANNER INTEGRATION
   ========================================== */
let html5QrcodeScanner = null;

// Hardware / Bluetooth Barcode Scanner Listener
let barcodeBuffer = '';
let barcodeTimer = null;

document.addEventListener('keydown', (e) => {
    // Avoid interfering when typing in normal input fields
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) {
        return;
    }

    if (e.key === 'Enter') {
        if (barcodeBuffer.trim().length > 0) {
            processScannedBarcode(barcodeBuffer.trim());
            barcodeBuffer = '';
        }
    } else if (e.key.length === 1) {
        barcodeBuffer += e.key;
        clearTimeout(barcodeTimer);
        barcodeTimer = setTimeout(() => { barcodeBuffer = ''; }, 200);
    }
});

function processScannedBarcode(barcode) {
    let items = JSON.parse(localStorage.getItem('totskie_inventory')) || [];
    let matchedItem = items.find(item => item.barcode === barcode || item.sku === barcode || item.id == barcode);
    
    if (matchedItem) {
        addToCart(matchedItem.id);
        showCustomAlert(`Added to Cart: ${matchedItem.name}`);
    } else {
        showCustomAlert(`Barcode "${barcode}" not found in inventory!`);
    }
}

// Camera Scanner Modal Logic
function openCameraScannerModal() {
    let modal = document.getElementById('cameraScannerModal');
    if (!modal) {
        const modalHtml = `
        <div class="modal-overlay" id="cameraScannerModal" style="z-index: 999999 !important;">
            <div class="modal-content" style="width: 320px; text-align: center; z-index: 1000000 !important;">
                <h3 style="margin-top:0; color:#38bdf8;">📷 Scan Barcode</h3>
                <div id="reader" style="width: 100%; min-height: 250px; background: #0f172a; border-radius: 8px; overflow: hidden; margin-bottom: 10px;"></div>
                <button class="modal-btn" style="background: #334155; color: #fff; width:100%; padding:8px;" onclick="closeCameraScannerModal()">Close Camera</button>
            </div>
        </div>`;
        document.body.insertAdjacentHTML('beforeend', modalHtml);
        modal = document.getElementById('cameraScannerModal');
    }
    modal.style.display = 'flex';

    if (typeof Html5QrcodeScanner !== 'undefined') {
        html5QrcodeScanner = new Html5QrcodeScanner("reader", { fps: 10, qrbox: { width: 200, height: 150 } }, false);
        html5QrcodeScanner.render((decodedText) => {
            processScannedBarcode(decodedText);
            closeCameraScannerModal();
        }, (error) => {
            // Ignore scan errors while searching for frame
        });
    } else {
        showCustomAlert("Camera scanner library not loaded. Check internet/local file.");
    }
}

function closeCameraScannerModal() {
    if (html5QrcodeScanner) {
        html5QrcodeScanner.clear().catch(err => console.error(err));
    }
    let modal = document.getElementById('cameraScannerModal');
    if (modal) modal.style.display = 'none';
}

/* ==========================================
   UPDATE ITEM FORM WITH BARCODE & CAMERA BUTTON
   ========================================== */

// Function to update item modal HTML with Barcode field
function patchItemModalForm() {
    let modal = document.getElementById('itemModal');
    if (modal) {
        let form = modal.querySelector('form') || modal.querySelector('.modal-content');
        if (form && !document.getElementById('itemBarcode')) {
            let barcodeGroup = document.createElement('div');
            barcodeGroup.style.margin = "8px 0";
            barcodeGroup.innerHTML = `
                <label style="display:block; font-size:12px; color:#cbd5e1; margin-bottom:4px;">Barcode / SKU:</label>
                <input type="text" id="itemBarcode" placeholder="e.g. 123456" style="width:100%; padding:8px; border-radius:6px; border:1px solid #475569; background:#0f172a; color:#fff; font-size:14px;">
            `;
            let nameInput = document.getElementById('itemName') || form.children[1];
            if (nameInput && nameInput.parentNode) {
                nameInput.parentNode.insertBefore(barcodeGroup, nameInput.nextSibling);
            }
        }
    }
}

// Ensure patch is applied when modal opens
const originalOpenItemModal = window.openItemModal || function(){};
window.openItemModal = function(editId = null) {
    if (typeof originalOpenItemModal === 'function') originalOpenItemModal(editId);
    patchItemModalForm();
    
    if (editId) {
        let items = JSON.parse(localStorage.getItem('totskie_inventory')) || [];
        let item = items.find(i => i.id == editId);
        if (item && document.getElementById('itemBarcode')) {
            document.getElementById('itemBarcode').value = item.barcode || item.sku || '';
        }
    } else {
        if (document.getElementById('itemBarcode')) document.getElementById('itemBarcode').value = '';
    }
};

// Override saveItem to include Barcode
const originalSaveItem = window.saveItem || function(){};
window.saveItem = function() {
    let barcodeVal = document.getElementById('itemBarcode') ? document.getElementById('itemBarcode').value.trim() : '';
    
    // Save process
    let items = JSON.parse(localStorage.getItem('totskie_inventory')) || [];
    let name = document.getElementById('itemName').value;
    let price = parseFloat(document.getElementById('itemPrice').value) || 0;
    let category = document.getElementById('itemCategory').value;
    let editId = document.getElementById('editItemId') ? document.getElementById('editItemId').value : null;

    if (!name || price <= 0) {
        showCustomAlert("Palihog input ug valid Name ug Price!");
        return;
    }

    if (editId) {
        let idx = items.findIndex(i => i.id == editId);
        if (idx !== -1) {
            items[idx].name = name;
            items[idx].price = price;
            items[idx].category = category;
            items[idx].barcode = barcodeVal;
        }
    } else {
        let newItem = {
            id: Date.now(),
            name: name,
            price: price,
            category: category,
            barcode: barcodeVal
        };
        items.push(newItem);
    }

    localStorage.setItem('totskie_inventory', JSON.stringify(items));
    if (typeof renderInventory === 'function') renderInventory();
    if (typeof renderPOSItems === 'function') renderPOSItems();
    closeItemModal();
    showCustomAlert("Item saved successfully with Barcode!");
};

// Add Camera Scan Button to Header on load
window.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => {
        let header = document.querySelector('header') || document.querySelector('.top-bar');
        if (header && !document.getElementById('btnCameraScan')) {
            let scanBtn = document.createElement('button');
            scanBtn.id = 'btnCameraScan';
            scanBtn.style.cssText = "background:#0284c7; color:#fff; border:none; padding:8px 12px; border-radius:6px; font-weight:bold; cursor:pointer; margin-left:10px;";
            scanBtn.innerHTML = "📷 Scan Barcode";
            scanBtn.onclick = function() { openCameraScannerModal(); };
            header.appendChild(scanBtn);
        }
    }, 800);
});

/* ==========================================
   DIRECT OVERRIDE FOR ITEM MODAL HTML WITH BARCODE
   ========================================== */
window.openItemModal = function(editId = null) {
    let modal = document.getElementById('itemModal');
    if (!modal) {
        // Kon wala pa ang modal, buhata nato nga kompleto na daan apil ang Barcode field
        const modalHtml = `
        <div class="modal-overlay" id="itemModal" style="display:flex; z-index: 999999 !important;">
            <div class="modal-content" style="width: 400px;">
                <h3 id="itemModalTitle" style="margin-top:0; color:#38bdf8;">Add / Edit Item</h3>
                <input type="hidden" id="editItemId">
                
                <div style="margin-bottom: 10px;">
                    <label style="display:block; font-size:12px; color:#cbd5e1; margin-bottom:4px;">Item Name:</label>
                    <input type="text" id="itemName" placeholder="Enter item name" style="width:100%; padding:8px; border-radius:6px; border:1px solid #475569; background:#0f172a; color:#fff; font-size:14px; box-sizing:border-box;">
                </div>

                <div style="margin-bottom: 10px;">
                    <label style="display:block; font-size:12px; color:#cbd5e1; margin-bottom:4px;">Barcode / SKU:</label>
                    <input type="text" id="itemBarcode" placeholder="Scan or type barcode (e.g. 123456)" style="width:100%; padding:8px; border-radius:6px; border:1px solid #475569; background:#0f172a; color:#fff; font-size:14px; box-sizing:border-box;">
                </div>

                <div style="margin-bottom: 10px;">
                    <label style="display:block; font-size:12px; color:#cbd5e1; margin-bottom:4px;">Price (₱):</label>
                    <input type="number" id="itemPrice" placeholder="0.00" style="width:100%; padding:8px; border-radius:6px; border:1px solid #475569; background:#0f172a; color:#fff; font-size:14px; box-sizing:border-box;">
                </div>

                <div style="margin-bottom: 15px;">
                    <label style="display:block; font-size:12px; color:#cbd5e1; margin-bottom:4px;">Category:</label>
                    <input type="text" id="itemCategory" placeholder="e.g. Drinks, Meals" style="width:100%; padding:8px; border-radius:6px; border:1px solid #475569; background:#0f172a; color:#fff; font-size:14px; box-sizing:border-box;">
                </div>

                <div style="display:flex; gap:10px;">
                    <button class="modal-btn" style="flex:1; background:#22c55e; color:#0f172a; font-weight:bold; padding:10px;" onclick="saveItem()">Save Item</button>
                    <button class="modal-btn" style="flex:1; background:#334155; color:#fff; padding:10px;" onclick="closeItemModal()">Cancel</button>
                </div>
            </div>
        </div>`;
        document.body.insertAdjacentHTML('beforeend', modalHtml);
        modal = document.getElementById('itemModal');
    }

    modal.style.display = 'flex';

    // Populate data if editing
    if (editId) {
        document.getElementById('itemModalTitle').innerText = "Edit Item";
        let items = JSON.parse(localStorage.getItem('totskie_inventory')) || [];
        let item = items.find(i => i.id == editId);
        if (item) {
            document.getElementById('editItemId').value = item.id;
            document.getElementById('itemName').value = item.name || '';
            document.getElementById('itemBarcode').value = item.barcode || item.sku || '';
            document.getElementById('itemPrice').value = item.price || '';
            document.getElementById('itemCategory').value = item.category || '';
        }
    } else {
        document.getElementById('itemModalTitle').innerText = "Add New Item";
        document.getElementById('editItemId').value = '';
        document.getElementById('itemName').value = '';
        document.getElementById('itemBarcode').value = '';
        document.getElementById('itemPrice').value = '';
        document.getElementById('itemCategory').value = '';
    }
};

function closeItemModal() {
    let modal = document.getElementById('itemModal');
    if (modal) modal.style.display = 'none';
}

/* ==========================================
   ROBUST DOM MUTATION OBSERVER FOR ITEM MODAL
   ========================================== */
// Kini nga code mo-monitor kung giunsa pag-abli ang modal ug awtomatiko nga i-inject ang Barcode field kung wala pa!
const observer = new MutationObserver((mutations) => {
    let modal = document.getElementById('itemModal') || document.querySelector('.modal');
    if (modal && modal.style.display !== 'none' && modal.style.display !== '') {
        // Tan-awon nato kung naa na ba ang barcode input
        if (!document.getElementById('itemBarcode')) {
            // Pangitaon nato ang asa ibutang (pananglitan human sa item name o price)
            let inputs = modal.querySelectorAll('input');
            if (inputs.length > 0) {
                let container = inputs[0].parentNode;
                let barcodeDiv = document.createElement('div');
                barcodeDiv.className = 'injected-barcode-group';
                barcodeDiv.style.cssText = 'margin: 8px 0; width: 100%;';
                barcodeDiv.innerHTML = `
                    <label style="display:block; font-size:12px; color:#38bdf8; margin-bottom:4px; font-weight:bold;">Barcode / SKU:</label>
                    <input type="text" id="itemBarcode" placeholder="Scan or type barcode (e.g. 123456)" style="width:100%; padding:8px; border-radius:6px; border:1px solid #38bdf8; background:#0f172a; color:#fff; font-size:14px; box-sizing:border-box;">
                `;
                // Isuksok nato human sa unang input
                inputs[0].parentNode.insertBefore(barcodeDiv, inputs[0].nextSibling);
            }
        }
    }
});

observer.observe(document.body, { childList: true, subtree: true, attributes: true });

/* ==========================================
   GUARANTEED BARCODE FIELD INJECTOR FOR ITEM MODAL
   ========================================== */
// Bantayan niini kung ablihan ang modal ug siguruha nga naa ang Barcode/SKU input
setInterval(() => {
    let modal = document.getElementById('itemModal') || document.querySelector('.modal-overlay[style*="flex"]') || document.querySelector('.modal');
    if (modal && modal.style.display !== 'none') {
        // Tan-awon nato kung naay input para sa item name o price sa sulod
        let nameInput = modal.querySelector('#itemName') || modal.querySelector('input[type="text"]');
        if (nameInput && !document.getElementById('itemBarcode')) {
            // Maghimo ta og barcode field container
            let parentDiv = nameInput.closest('div') || nameInput.parentNode;
            if (parentDiv) {
                let barcodeWrapper = document.createElement('div');
                barcodeWrapper.style.cssText = "margin-top: 10px; margin-bottom: 10px; width: 100%;";
                barcodeWrapper.innerHTML = `
                    <label style="display:block; font-size:11px; color:#38bdf8; margin-bottom:4px; font-weight:bold;">Barcode / SKU:</label>
                    <input type="text" id="itemBarcode" placeholder="Scan or type barcode (e.g. 123456)" style="width:100%; padding:8px; border-radius:6px; border:1px solid #38bdf8; background:#0f172a; color:#fff; font-size:13px; box-sizing:border-box;">
                `;
                parentDiv.parentNode.insertBefore(barcodeWrapper, parentDiv.nextSibling);
            }
        }
    }
}, 300);

/* ==========================================
   HYBRID DISCOUNT SYSTEM LOGIC
   ========================================== */
window.currentDiscount = {
    label: '',
    value: 0,
    type: 'none' // 'percent' or 'fixed'
};

function openDiscountModal() {
    document.getElementById('discountModal').style.display = 'flex';
}

function closeDiscountModal() {
    document.getElementById('discountModal').style.display = 'none';
}

function applyPresetDiscount(label, val, type) {
    window.currentDiscount = { label: label, value: val, type: type };
    closeDiscountModal();
    if(typeof updateCartUI === 'function') updateCartUI();
    if(typeof calculateTotal === 'function') calculateTotal();
    alert("Discount Applied: " + label);
}

function applyCustomDiscount() {
    const type = document.getElementById('customDiscountType').value;
    const val = parseFloat(document.getElementById('customDiscountVal').value) || 0;
    let label = document.getElementById('customDiscountLabel').value.trim();

    if (val <= 0) {
        alert("Palihug pag-enter og sakto nga discount value.");
        return;
    }

    if (!label) {
        label = type === 'percent' ? `Custom ${val}%` : `Custom ₱${val}`;
    }

    window.currentDiscount = { label: label, value: val, type: type };
    closeDiscountModal();
    if(typeof updateCartUI === 'function') updateCartUI();
    if(typeof calculateTotal === 'function') calculateTotal();
    alert("Applied: " + label);
}

function removeDiscount() {
    window.currentDiscount = { label: '', value: 0, type: 'none' };
    closeDiscountModal();
    if(typeof updateCartUI === 'function') updateCartUI();
    if(typeof calculateTotal === 'function') calculateTotal();
    alert("Discount removed.");
}

function getDiscountAmount(subtotal) {
    if (!window.currentDiscount || window.currentDiscount.type === 'none') return 0;
    if (window.currentDiscount.type === 'percent') {
        return subtotal * (window.currentDiscount.value / 100);
    } else if (window.currentDiscount.type === 'fixed') {
        return Math.min(subtotal, window.currentDiscount.value);
    }
    return 0;
}

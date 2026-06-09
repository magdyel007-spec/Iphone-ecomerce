// =============================================
// LOJA — JS PRINCIPAL
// Funções:
// 1. Configurações globais
// 2. Buscar e renderizar produtos
// 3. Filtro de categoria (múltipla seleção)
// 4. Paginação
// 5. Modal de produto
// 6. Pesquisa
// =============================================
 
 
// =============================================
// 1. CONFIGURAÇÕES GLOBAIS
// =============================================
 
const PRODUTOS_POR_PAGINA = 20
const WHATSAPP = 'http://api.whatsapp.com/send?phone=5566999257823'
 
let paginaAtual = 1
let categoriasFiltro = []
let termoPesquisa = ''
let totalProdutos = 0
let todosProdutosCache = [] // cache local pra não rebuscar tudo toda vez
 
 
// =============================================
// UTILITÁRIOS
// =============================================
 
// Sanitiza texto pra evitar XSS — nunca injeta HTML direto do banco
function sanitizar(str) {
  const div = document.createElement('div')
  div.textContent = str || ''
  return div.innerHTML
}
 
function formatarPreco(valor) {
  return parseFloat(valor).toFixed(2).replace('.', ',')
}
 
function parsearJSON(str, fallback) {
  try { return JSON.parse(str) }
  catch { return fallback }
}
 
 
// =============================================
// 2. BUSCAR E RENDERIZAR PRODUTOS
// =============================================
 
async function buscarProdutos(forcarBusca = false) {
  const grid = document.getElementById('produtosGrid')
  const loadingMsg = document.getElementById('loadingMsg')
 
  grid.innerHTML = ''
  loadingMsg.style.display = 'block'
  loadingMsg.textContent = 'Carregando produtos...'
 
  try {
    // Só busca do banco se não tiver cache ou se forçar
    if (todosProdutosCache.length === 0 || forcarBusca) {
      let query = supabase
        .from('produtos')
        .select('*')
        .order('created_at', { ascending: false })
 
      const { data, error } = await query
      if (error) throw error
      todosProdutosCache = data || []
    }
 
    // Filtra por nome no cliente
    let produtosFiltrados = todosProdutosCache
 
    if (termoPesquisa) {
      const termo = termoPesquisa.toLowerCase()
      produtosFiltrados = produtosFiltrados.filter(p =>
        p.nome && p.nome.toLowerCase().includes(termo)
      )
    }
 
    // Filtra por categoria no cliente
    if (categoriasFiltro.length > 0) {
      produtosFiltrados = produtosFiltrados.filter(p => {
        const cats = parsearJSON(p.categoria, [p.categoria])
        const catsArray = Array.isArray(cats) ? cats : [cats]
        return categoriasFiltro.some(f => catsArray.includes(f))
      })
    }
 
    totalProdutos = produtosFiltrados.length
    loadingMsg.style.display = 'none'
 
    if (produtosFiltrados.length === 0) {
      loadingMsg.textContent = 'Nenhum produto encontrado.'
      loadingMsg.style.display = 'block'
      document.getElementById('paginacao').innerHTML = ''
      return
    }
 
    // Paginação no cliente
    const offset = (paginaAtual - 1) * PRODUTOS_POR_PAGINA
    const pagina = produtosFiltrados.slice(offset, offset + PRODUTOS_POR_PAGINA)
 
    pagina.forEach((produto, index) => {
      const card = criarCard(produto)
      grid.appendChild(card)
      setTimeout(() => card.classList.add('visivel'), index * 60)
    })
 
    renderPaginacao()
 
  } catch (err) {
    console.error('Erro ao buscar produtos:', err)
    loadingMsg.textContent = 'Erro ao carregar produtos. Tente novamente.'
    loadingMsg.style.display = 'block'
  }
}
 
// Cria o card HTML de um produto — com sanitização XSS
function criarCard(produto) {
  const fotos = parsearJSON(produto.fotos, [])
  const fotoCapas = fotos.length > 0 ? fotos[0] : 'img/sem-foto.png'
 
  const cats = parsearJSON(produto.categoria, [produto.categoria])
  const catsArray = Array.isArray(cats) ? cats : [cats]
  const isOferta = catsArray.includes('ofertas')
 
  const card = document.createElement('div')
  card.className = `card-produto${isOferta ? ' card-oferta' : ''}`
 
  // Cria elementos manualmente pra evitar XSS
  const imgWrap = document.createElement('div')
  imgWrap.className = 'card-img-wrap'
 
  const img = document.createElement('img')
  img.src = fotoCapas
  img.alt = produto.nome || 'Produto'
  img.loading = 'lazy'
  imgWrap.appendChild(img)
 
  const info = document.createElement('div')
  info.className = 'card-info'
 
  const nome = document.createElement('p')
  nome.className = 'card-nome'
  nome.textContent = produto.nome || '' // textContent é seguro contra XSS
 
  info.appendChild(nome)
 
  if (isOferta && produto.preco_original) {
    const precoOrig = document.createElement('p')
    precoOrig.className = 'card-preco-original'
    precoOrig.textContent = `R$ ${formatarPreco(produto.preco_original)}`
 
    const precoOferta = document.createElement('p')
    precoOferta.className = 'card-preco card-preco-oferta'
    precoOferta.textContent = `R$ ${formatarPreco(produto.preco)}`
 
    info.appendChild(precoOrig)
    info.appendChild(precoOferta)
  } else {
    const preco = document.createElement('p')
    preco.className = 'card-preco'
    preco.textContent = `R$ ${formatarPreco(produto.preco)}`
    info.appendChild(preco)
  }
 
  card.appendChild(imgWrap)
  card.appendChild(info)
  card.addEventListener('click', () => abrirModal(produto))
 
  return card
}
 
 
// =============================================
// 3. FILTRO DE CATEGORIA — MÚLTIPLA SELEÇÃO
// =============================================
 
document.querySelectorAll('.categoria-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const cat = btn.dataset.categoria
 
    if (cat === 'todos') {
      categoriasFiltro = []
      document.querySelectorAll('.categoria-btn').forEach(b => b.classList.remove('ativo'))
      btn.classList.add('ativo')
    } else {
      document.querySelector('.categoria-btn[data-categoria="todos"]').classList.remove('ativo')
 
      if (categoriasFiltro.includes(cat)) {
        categoriasFiltro = categoriasFiltro.filter(c => c !== cat)
        btn.classList.remove('ativo')
      } else {
        categoriasFiltro.push(cat)
        btn.classList.add('ativo')
      }
 
      if (categoriasFiltro.length === 0) {
        document.querySelector('.categoria-btn[data-categoria="todos"]').classList.add('ativo')
      }
    }
 
    paginaAtual = 1
    buscarProdutos() // usa cache, não rebusca do banco
  })
})
 
 
// =============================================
// 4. PAGINAÇÃO
// =============================================
 
function renderPaginacao() {
  const container = document.getElementById('paginacao')
  container.innerHTML = ''
 
  const totalPaginas = Math.ceil(totalProdutos / PRODUTOS_POR_PAGINA)
  if (totalPaginas <= 1) return
 
  for (let i = 1; i <= totalPaginas; i++) {
    const btn = document.createElement('button')
    btn.className = `btn-pagina${i === paginaAtual ? ' ativo' : ''}`
    btn.textContent = i
 
    btn.addEventListener('click', () => {
      paginaAtual = i
      window.scrollTo({ top: 0, behavior: 'smooth' })
      buscarProdutos() // usa cache
    })
 
    container.appendChild(btn)
  }
}
 
 
// =============================================
// 5. MODAL DE PRODUTO
// =============================================
 
function garantirModal() {
  if (document.getElementById('modalProduto')) return
 
  const modal = document.createElement('div')
  modal.id = 'modalProduto'
  modal.className = 'modal-overlay'
  modal.innerHTML = `
    <div class="modal-box">
      <button class="modal-fechar" id="modalFechar" aria-label="Fechar">×</button>
      <div class="modal-galeria">
        <div class="modal-fotos" id="modalFotos"></div>
        <button class="galeria-btn galeria-prev" id="galeriaPrev">‹</button>
        <button class="galeria-btn galeria-next" id="galeriaNext">›</button>
        <div class="galeria-dots" id="galeriaDots"></div>
      </div>
      <div class="modal-info">
        <h2 class="modal-nome" id="modalNome"></h2>
        <div class="modal-precos" id="modalPrecos"></div>
        <p class="modal-cor" id="modalCor"></p>
        <div class="modal-tamanhos-wrap" id="modalTamanhosWrap">
          <p class="modal-label">Tamanhos</p>
          <div class="modal-tamanhos" id="modalTamanhos"></div>
        </div>
        <a class="btn-whatsapp" id="btnWhatsapp" target="_blank" rel="noopener noreferrer">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
          </svg>
          Comprar no WhatsApp
        </a>
      </div>
    </div>
  `
 
  document.body.appendChild(modal)
  document.getElementById('modalFechar').addEventListener('click', fecharModal)
  modal.addEventListener('click', e => { if (e.target === modal) fecharModal() })
  document.addEventListener('keydown', e => { if (e.key === 'Escape') fecharModal() })
}
 
let fotoAtual = 0
let totalFotos = 0
 
function abrirModal(produto) {
  garantirModal()
 
  const fotos = parsearJSON(produto.fotos, [])
  const tamanhos = parsearJSON(produto.tamanhos, [])
 
  const cats = parsearJSON(produto.categoria, [produto.categoria])
  const catsArray = Array.isArray(cats) ? cats : [cats]
  const isOferta = catsArray.includes('ofertas')
 
  fotoAtual = 0
  totalFotos = fotos.length
 
  const modalFotos = document.getElementById('modalFotos')
  modalFotos.innerHTML = ''
  fotos.forEach(url => {
    const img = document.createElement('img')
    img.src = url
    img.alt = produto.nome || 'Produto'
    img.className = 'modal-foto'
    modalFotos.appendChild(img)
  })
  atualizarCarrossel()
 
  const dots = document.getElementById('galeriaDots')
  dots.innerHTML = ''
  fotos.forEach((_, i) => {
    const dot = document.createElement('button')
    dot.className = `galeria-dot${i === 0 ? ' ativo' : ''}`
    dot.addEventListener('click', () => { fotoAtual = i; atualizarCarrossel() })
    dots.appendChild(dot)
  })
 
  document.getElementById('galeriaPrev').onclick = () => {
    fotoAtual = (fotoAtual - 1 + totalFotos) % totalFotos
    atualizarCarrossel()
  }
  document.getElementById('galeriaNext').onclick = () => {
    fotoAtual = (fotoAtual + 1) % totalFotos
    atualizarCarrossel()
  }
 
  document.getElementById('galeriaPrev').style.display = totalFotos > 1 ? 'flex' : 'none'
  document.getElementById('galeriaNext').style.display = totalFotos > 1 ? 'flex' : 'none'
 
  // Usa textContent em vez de innerHTML — seguro contra XSS
  document.getElementById('modalNome').textContent = produto.nome || ''
 
  const precos = document.getElementById('modalPrecos')
  precos.innerHTML = ''
 
  if (isOferta && produto.preco_original) {
    const orig = document.createElement('span')
    orig.className = 'modal-preco-original'
    orig.textContent = `R$ ${formatarPreco(produto.preco_original)}`
 
    const oferta = document.createElement('span')
    oferta.className = 'modal-preco-oferta'
    oferta.textContent = `R$ ${formatarPreco(produto.preco)}`
 
    precos.appendChild(orig)
    precos.appendChild(oferta)
  } else {
    const preco = document.createElement('span')
    preco.className = 'modal-preco'
    preco.textContent = `R$ ${formatarPreco(produto.preco)}`
    precos.appendChild(preco)
  }
 
  document.getElementById('modalCor').textContent = `Cor: ${produto.cor || ''}`
 
  const tamanhosDiv = document.getElementById('modalTamanhos')
  tamanhosDiv.innerHTML = ''
  tamanhos.forEach(tam => {
    const box = document.createElement('div')
    box.className = 'tamanho-box'
    box.textContent = tam
    tamanhosDiv.appendChild(box)
  })
 
  // Sanitiza o nome na mensagem do WhatsApp
  const nomeSeguro = (produto.nome || '').replace(/[<>"'&]/g, '')
  const corSegura = (produto.cor || '').replace(/[<>"'&]/g, '')
  const msg = encodeURIComponent(`Olá! Tenho interesse no produto: *${nomeSeguro}*\nCor: ${corSegura}`)
  document.getElementById('btnWhatsapp').href = `${WHATSAPP}&text=${msg}`
 
  document.getElementById('modalProduto').classList.add('aberto')
  document.body.style.overflow = 'hidden'
}
 
function fecharModal() {
  const modal = document.getElementById('modalProduto')
  if (modal) modal.classList.remove('aberto')
  document.body.style.overflow = ''
}
 
function atualizarCarrossel() {
  document.querySelectorAll('.modal-foto').forEach((f, i) => {
    f.style.display = i === fotoAtual ? 'block' : 'none'
  })
  document.querySelectorAll('.galeria-dot').forEach((d, i) => {
    d.classList.toggle('ativo', i === fotoAtual)
  })
}
 
 
// =============================================
// 6. PESQUISA
// =============================================
 
let timeoutPesquisa = null
 
document.getElementById('inputPesquisa').addEventListener('input', e => {
  clearTimeout(timeoutPesquisa)
  timeoutPesquisa = setTimeout(() => {
    termoPesquisa = e.target.value.trim()
    paginaAtual = 1
    buscarProdutos() // usa cache, não rebusca do banco
  }, 400)
})
 
 
// =============================================
// INICIALIZA — busca do banco apenas 1 vez
// =============================================
buscarProdutos(true)
 

 

/* Dados reais extraidos de https://www.vonixx.com.br/produto/<slug>/ (consulta em 01/12/2026).
   Somente o que o site informa: descricao, modo de uso, diluicao, tamanhos. Precos: o site nao exibe (so "Compre agora"), entao nao ha preco aqui.
   Campos de simulacao (tool, fx, act) sao do conceito, nao da marca. */
window.VX = (function () {
  const SITE = 'https://www.vonixx.com.br/produto/';
  /* act: lista de {t: textura de mascara, d: [r,g,b,a] delta por segundo (negativo apaga), m: [texModulador, canal, inverter]} */
  const P = [
    {
      id: 'vfloc', slug: 'v-floc', name: 'V-FLOC', kind: 'Lava autos super concentrado', cat: 'Lavagem',
      img: 'v-floc.webp', sizes: '240 ml · 500 ml · 1,5 L · 3 L · 5 L',
      about: 'Lava autos de alta performance e pH neutro. Alto grau de lubrificação, que melhora o deslize da luva de microfibra e reduz as chances de micro-riscos na pintura. Também promove brilho e aspecto de renovação.',
      how: ['Realizar a pré-lavagem do veículo para retirada do excesso de sujeira.', 'Diluir aproximadamente 10 ml de V-FLOC em 4 litros de água e ajustar conforme o nível de sujeira.', 'Iniciar a lavagem com Luva de Microfibra Vonixx, sempre pela parte superior do veículo.', 'Enxaguar até a retirada de todo o produto.'],
      dil: '1:20 na Snow Foam · 1:400 em lavagem comum com balde', tags: ['pH neutro', 'Alto rendimento'],
      acc: 'Aplicado aqui com o canhão Snow Foam Pro (acessório Vonixx)',
      tool: 'foam', toolLabel: 'Canhão Snow Foam Pro', r: 0.115, fx: 'foam',
      act: [{ t: 1, d: [0, 0, 1.5, 0] }, { t: 0, d: [0, -0.12, 0, 0] }],
      coverZone: 'body', step: 1
    },
    {
      id: 'jet', slug: 'lavadora-alta-pressao-pro', name: 'Lavadora Alta Pressão Pro', kind: 'Equipamento · 2100 W', cat: 'Equipamentos', short: 'Lavadora',
      img: 'lavadora.webp', sizes: '127 V e 220 V',
      about: 'Lavadora de alta pressão Vonixx Pro com motor de indução. Pressão máxima de 2320 psi e vazão de 7,8 l/min, rodas e alça de transporte e alcance de 10 metros.',
      how: [], dil: '', tags: ['2100 W', 'Motor à indução'],
      tool: 'jet', toolLabel: 'Lavadora Pro (jato)', r: 0.1, fx: 'jet',
      act: [{ t: 0, d: [0, 0, 0, -9], m: [2, 0, 0] }, { t: 0, d: [-0.7, -0.5, 0, 0] }, { t: 1, d: [0, 0, -3.2, -2.6] }, { t: 2, d: [-3, 0, -3, -0.5] }, { t: 2, d: [0, 0.9, 0, 0] }],
      coverZone: 'body', step: 2
    },
    {
      id: 'strike', slug: 'strike', name: 'STRIKE', kind: 'Removedor de piche e cola', cat: 'Descontaminação',
      img: 'strike.webp', sizes: 'Consulte o site',
      about: 'Fórmula balanceada que age na remoção de piche e da maioria dos resíduos de cola de adesivos e etiquetas. À base de solvente de laranja. Não prejudica o verniz. Não recomendado em faróis ou superfícies de policarbonato.',
      how: ['Pulverizar uma pequena quantidade na área a ser limpa.', 'Aguardar 1 minuto e esfregar com pincel ou pano de microfibra até sentir o desprendimento.', 'Pulverizar água em abundância e continuar esfregando até remover o resíduo.', 'Secar com microfibra limpa e seca. Fazer teste em área pequena antes.'],
      dil: 'Pronto uso', tags: ['Solvente de laranja', 'Pronto uso'],
      tool: 'spray', toolLabel: 'Gatilho + microfibra', r: 0.06, fx: 'spray',
      act: [{ t: 0, d: [0, 0, -1.7, 0] }],
      coverZone: 'body', step: 3
    },
    {
      id: 'izer', slug: 'izer', name: 'IZER', kind: 'Descontaminante ferroso', cat: 'Descontaminação',
      img: 'izer.webp', sizes: '500 ml · 1,5 L · 3 L',
      about: 'Descontaminante ferroso de pH neutro. Remove fuligem de freio oxidado em rodas e age na eliminação da oxidação de material ferroso da pintura. Não indicado para superfícies zincadas.',
      how: ['Certificar-se de que a superfície esteja fria.', 'Pulverizar uma pequena quantidade de produto.', 'Aguardar de 2 a 3 minutos e observar a formação de uma cor roxa ou mais escura.', 'Esfregar com escova, pincel ou luva de microfibra.', 'Enxaguar com lavadora de alta pressão.'],
      dil: 'Pronto uso', tags: ['pH neutro', 'Remove oxidação'],
      note: 'Se não houver mudança de cor, não há contaminação ferrosa.',
      tool: 'spray', toolLabel: 'Gatilho IZER', r: 0.07, fx: 'purple',
      act: [{ t: 2, d: [5, 0, 0, 0], m: [0, 3, 0] }],
      coverZone: 'body', step: 4
    },
    {
      id: 'vmol', slug: 'v-mol', name: 'V-MOL', kind: 'Lava autos desincrustante', cat: 'Lavagem',
      img: 'v-mol.webp', sizes: '500 ml · 1,5 L · 5 L',
      about: 'Lava autos de pH levemente básico que não agride a superfície. Ideal para remover sujeiras mais difíceis, como barro e óleo.',
      how: ['Diluir o produto na proporção indicada.', 'Lavar com luva de microfibra, sempre pelas partes superiores.', 'Mergulhar a luva na solução e esfregar suavemente.', 'Enxaguar até a retirada de todo o produto.', 'Secar por completo para evitar manchas.'],
      dil: 'Leve 1:100 · Média 1:50 · Pesada 1:10', tags: ['Concentrado', 'Alta performance'],
      tool: 'glove', toolLabel: 'Luva de microfibra', r: 0.075, fx: 'suds',
      act: [{ t: 0, d: [-2.4, -2.2, 0, 0] }, { t: 2, d: [0, 0, 0, -0.5] }],
      coverZone: 'body', step: 5
    },
    {
      id: 'vlub', slug: 'v-lub-3', name: 'V-LUB + Luva Clay Bar', kind: 'Lubrificante para descontaminação', cat: 'Descontaminação',
      img: 'v-lub.webp', img2: 'clay.webp', sizes: '500 ml · 3 L',
      about: 'Lubrificante para barra descontaminante, com agentes que reduzem o atrito e permitem um deslize suave na pintura. A Luva Clay Bar remove contaminantes da pintura e é recomendada para exteriores e vidros.',
      how: ['Realizar a lavagem prévia do veículo e garantir a pintura fria.', 'Pulverizar uma pequena quantidade de V-Lub em áreas de até 40 cm x 40 cm.', 'Passar a barra (ou luva) em movimentos leves até sentir a superfície lisa.', 'Antes que seque, finalizar com toalha de microfibra limpa e seca.'],
      dil: 'Pronto uso', tags: ['Reduz o atrito', 'Promove brilho'],
      tool: 'clay', toolLabel: 'Luva Clay Bar', r: 0.065, fx: 'lube',
      act: [{ t: 1, d: [-1.8, 0, 0, 0] }, { t: 2, d: [0, 0, 1.6, 0] }],
      coverZone: 'body', step: 6
    },
    {
      id: 'towel', slug: 'toalha-de-microfibra-diamond-260gsm-40x60cm', name: 'Toalha Diamond 260 GSM', kind: 'Toalha de microfibra · 40 x 60 cm', cat: 'Acessórios', short: 'Toalha',
      img: 'toalha.webp', sizes: '260 GSM · 40 cm x 60 cm',
      about: 'Toalha de microfibra Vonixx Diamond, 260 GSM, 40 cm x 60 cm. Nas fichas dos lava-autos, a Vonixx indica secar o veículo com toalha de secagem Vonixx.',
      how: [], dil: '', tags: ['260 GSM', '40 x 60 cm'],
      tool: 'towel', toolLabel: 'Toalha de microfibra', r: 0.09, fx: 'wipe',
      act: [{ t: 2, d: [0, -3.4, -3, 0] }, { t: 1, d: [0, 0, 0, -1.2] }],
      coverZone: 'body', step: 7
    },
    {
      id: 'vpolish', slug: 'v-polish', name: 'V-POLISH', kind: 'Polidor de refino e lustro', cat: 'Polimento', opt: true,
      img: 'v-polish.webp', sizes: '500 ml',
      about: 'Composto polidor de refino com tecnologia VHP (Voxer Hybrid Polish). Excelente acabamento para todos os tipos de vernizes e remove facilmente microriscos. Uso recomendado para vernizes duros.',
      how: ['Limpar e descontaminar bem a superfície.', 'Aplicar em área não superior a 50 cm x 50 cm.', 'Efetuar o polimento até obter o brilho desejado.', 'Limpar com toalha de microfibra limpa e seca. Se necessário, repetir.'],
      dil: 'Pronto uso', tags: ['Tecnologia VHP', 'Remove microriscos'],
      tool: 'polish', toolLabel: 'Politriz + boina', r: 0.075, fx: 'polish',
      act: [{ t: 1, d: [0, -1.5, 0, 0] }, { t: 4, d: [0, 0, 0, 1.5] }],
      coverZone: 'body', step: 8
    },
    {
      id: 'native', slug: 'native-paste-wax', name: 'NATIVE PASTE WAX', kind: 'Cera de carnaúba em pasta', cat: 'Proteção',
      img: 'native.webp', sizes: '100 ml',
      about: 'Cera de carnaúba de alto padrão, feita com cera brasileira extraída de árvores nativas do Ceará. Toque aveludado e brilho quente. Isenta de fragrância. Composta por 50% de cera de carnaúba em volume.',
      how: ['Lavar bem o veículo e garantir que a pintura esteja isenta de contaminantes.', 'Aplicar com o aplicador de espuma da embalagem, em movimentos uniformes.', 'Aguardar de 3 a 5 minutos.', 'Remover com toalha de microfibra Vonixx, observando o brilho desejado.'],
      dil: '', tags: ['Carnaúba tipo 1', 'Brilho quente'],
      tool: 'applicator', toolLabel: 'Aplicador de espuma', r: 0.07, fx: 'wax',
      act: [{ t: 3, d: [0.95, 0, 0, 0], m: [2, 1, 1] }],
      coverZone: 'body', step: 9
    },
    {
      id: 'v80', slug: 'v80', name: 'V80', kind: 'Selante sintético', cat: 'Proteção',
      img: 'v80.webp', sizes: '240 ml · 500 ml',
      about: 'Selante sintético que oferece proteção avançada e propriedades hidrofóbicas à pintura. Ajuda a eliminar pequenas imperfeições e proporciona brilho profundo e molhado. Até cinco meses de proteção. Não recomendado em plásticos.',
      how: ['Agitar bem o produto antes de usar.', 'Aplicar pequena quantidade com aplicador de espuma, em movimentos circulares e uniformes.', 'Aguardar secar por, no mínimo, 15 minutos.', 'Remover com toalha de microfibra limpa e seca.'],
      dil: 'Pronto uso', tags: ['Até 5 meses', 'Proteção UV'],
      tool: 'applicator', toolLabel: 'Aplicador de espuma', r: 0.07, fx: 'wax',
      act: [{ t: 3, d: [0, 0.95, 0, 0], m: [2, 1, 1] }],
      coverZone: 'body', step: 9
    },
    {
      id: 'hydrox', slug: 'hydrox-pro', name: 'HYDROX PRO', kind: 'Coating cerâmico hidro-reativo', cat: 'Proteção',
      img: 'hydrox-pro.webp', sizes: '240 ml · 500 ml',
      about: 'Coating cerâmico hidro-reativo e de alta concentração, ativado pela água, sem necessidade de toque. Proteção de até 10 meses na pintura, toque liso e mais brilho. Também pode ser aplicado em vidros para melhorar a hidrorrepelência.',
      how: ['Lavar bem o veículo.', 'Fazer a diluição conforme a tabela do produto.', 'Com o carro ainda molhado e a pintura fria, pulverizar o produto diluído sem deixar secar.', 'Enxaguar imediatamente com lavadora de alta pressão para ativar e observar a hidrorrepelência.', 'Secar o veículo.'],
      dil: '1:20 · 1:40 · 1:60', tags: ['Até 10 meses', 'Nanotecnológico'],
      need: 'wet', needMsg: 'O HYDROX PRO é aplicado com o carro molhado e a pintura fria. Enxágue o carro antes.',
      tool: 'spray', toolLabel: 'Pulverizador', r: 0.085, fx: 'spray',
      act: [{ t: 3, d: [0, 0, 1.1, 0], m: [2, 1, 0] }],
      coverZone: 'body', step: 9
    },
    {
      id: 'glazy', slug: 'glazy', name: 'GLAZY', kind: 'Para vidros em geral · 4 em 1', cat: 'Vidros',
      img: 'glazy.webp', sizes: '500 ml · 1,5 L · 5 L',
      about: 'Produto 4 em 1 para vidros em geral: limpa, protege, condiciona e atua como redutor de riscos. Deixa toque liso e aspecto de vidro novo. Também serve para espelhos e telas.',
      how: ['Pulverizar uma pequena quantidade diretamente nos vidros.', 'Espalhar rapidamente com uma microfibra específica para vidros.', 'Virar a microfibra ou usar uma segunda para dar acabamento.', 'Se necessário, repetir.'],
      dil: 'Pronto uso', tags: ['4 em 1', 'Redutor de riscos'],
      tool: 'spray', toolLabel: 'Gatilho + microfibra', r: 0.06, fx: 'spray',
      act: [{ t: 2, d: [0, 0, 0, -2.6] }, { t: 4, d: [0, 0, 1.4, 0] }],
      coverZone: 'glass', step: 10
    },
    {
      id: 'delet', slug: 'delet', name: 'DELET', kind: 'Limpador para pneus e borrachas', cat: 'Pneus',
      img: 'delet.webp', sizes: '500 ml · 1,5 L · 5 L',
      about: 'Limpador de alta performance para remover sujidade severa em pneus e borrachas, sem deixar aspecto acinzentado. Ajuda a melhorar a performance dos produtos que condicionam os pneus.',
      how: ['Com o pneu ainda seco, pulverizar a espuma do produto.', 'Deixar agir de 30 a 60 segundos, até a espuma mudar de branco para cinza, marrom ou preto.', 'Esfregar por completo com uma escova para pneus.', 'Enxaguar com jato d’água. Se necessário, repetir.'],
      dil: 'Pronto uso', tags: ['Alta performance', 'Não deixa aspecto acinzentado'],
      tool: 'brush', toolLabel: 'Escova para pneus', r: 0.06, fx: 'dirtfoam',
      act: [{ t: 3, d: [0, 0, 0, -1.7] }],
      coverZone: 'rub', step: 11
    },
    {
      id: 'vexus', slug: 'vexus', name: 'VEXUS', kind: 'Limpador de rodas e motores', cat: 'Rodas',
      img: 'vexus.webp', sizes: '500 ml · 1,5 L · 5 L',
      about: 'Limpador de alta performance para rodas e motores. Remove a sujeira sem agredir as rodas nem as partes do motor, seja plástico, pintura, borracha ou metal.',
      how: ['Pulverizar uma pequena quantidade na superfície fria.', 'Com escova ou pincel, esfregar até notar o desprendimento da sujeira.', 'Usar um jato d’água para enxaguar por completo e em seguida secar.'],
      dil: 'Pronto uso', tags: ['Rodas e motores', 'Não agride'],
      tool: 'spray', toolLabel: 'Gatilho VEXUS', r: 0.07, fx: 'dirtfoam',
      act: [{ t: 0, d: [-2.4, -2.2, 0, 0] }],
      coverZone: 'body', step: 4
    },
    {
      id: 'shiny', slug: 'shiny', name: 'SHINY', kind: 'Proteção e brilho para pneus', cat: 'Pneus',
      img: 'shiny.webp', sizes: '240 ml · 500 ml · 1,5 L',
      about: 'Mantém a beleza e o brilho dos pneus por mais tempo; protege e revitaliza a borracha. Até 60 dias de durabilidade, não sai ao contato com a água e rende de 15 a 20 aplicações.',
      how: ['Limpar bem a superfície.', 'Aplicar com aplicador de espuma.', 'Aplicar até a completa revitalização.', 'Se necessário, repetir.'],
      dil: 'Pronto uso', tags: ['Até 60 dias', 'Rende 15 a 20 aplicações'],
      need: 'tireclean', needMsg: 'Limpe bem os pneus antes (DELET). O SHINY é aplicado sobre superfície limpa.',
      tool: 'applicator', toolLabel: 'Aplicador de espuma', r: 0.06, fx: 'wax',
      act: [{ t: 4, d: [1.1, 0, 0, 0], m: [3, 3, 1] }],
      coverZone: 'rub', step: 11
    },
    {
      id: 'restaurax', slug: 'restaurax', name: 'RESTAURAX', kind: 'Restaurador de plásticos', cat: 'Plásticos',
      img: 'restaurax.webp', sizes: '240 ml · 500 ml · 1,5 L',
      about: 'Renova e restaura plásticos como para-choques, painéis e laterais de portas. Polímeros especiais protegem contra a ação do tempo e dão brilho. Não acumula poeira. Até 60 dias nos plásticos externos. Não recomendado em couro.',
      how: ['Limpar bem a superfície e aplicar com aplicador de espuma até a completa restauração.', 'Repetir a aplicação a cada 60 dias na parte externa.', 'Para menos brilho, finalizar com uma microfibra.'],
      dil: 'Pronto uso', tags: ['Protege contra o tempo', 'Não acumula poeira'],
      need: 'tireclean', needMsg: 'Limpe bem os plásticos antes. O RESTAURAX é aplicado sobre superfície limpa.',
      tool: 'applicator', toolLabel: 'Aplicador de espuma', r: 0.06, fx: 'wax',
      act: [{ t: 4, d: [0, 1.1, 0, 0], m: [3, 3, 1] }],
      coverZone: 'rub', step: 11
    }
    ,
    {
      id: 'luva', slug: 'luva-de-microfibra', name: 'Luva de microfibra', kind: 'Acessório de lavagem', cat: 'Acessórios',
      img: 'v-floc.webp', sizes: '',
      about: 'Acessório (não é produto): serve para espalhar e esfregar o V-Floc, o V-Mol ou o Hydrox Wash, sempre de cima para baixo. A espuma vem do produto, não da luva.',
      how: ['Mergulhar a luva na solução.', 'Lavar de cima para baixo.', 'Enxaguar até retirar todo o produto.'],
      dil: '', tags: [],
      tool: 'glove', toolLabel: 'Luva de microfibra', r: 0.075, fx: 'suds',
      act: [{ t: 0, d: [-2.4, -2.2, 0, 0] }, { t: 2, d: [0, 0, 0, -0.5] }],
      coverZone: 'body', step: 5
    },
    {
      id: 'sinergy', slug: 'sinergywheel', name: 'SINERGY WHEEL', kind: 'Coating spray para rodas', cat: 'Rodas',
      img: 'sinergy-wheel.webp', sizes: 'Consulte o site',
      about: 'Coating spray que protege e dá brilho às rodas por até 6 meses. Aplicado com a roda limpa e seca, sem enxágue.',
      how: ['Garantir a roda limpa e seca.', 'Pulverizar uma pequena quantidade.', 'Finalizar com microfibra limpa e macia.'],
      dil: 'Pronto uso', tags: ['Até 6 meses'],
      tool: 'spray', toolLabel: 'Pulverizador', r: 0.07, fx: 'spray',
      act: [{ t: 0, d: [-2.4, -2.2, 0, 0] }, { t: 1, d: [-1.5, 0, 0, 0] }],
      coverZone: 'rub', step: 11
    },
    {
      id: 'hydroxwash', slug: 'hydrox-wash', name: 'HYDROX WASH', kind: 'Lava autos 2 em 1 com proteção SiO2', cat: 'Lavagem',
      img: 'hydrox-wash.webp', sizes: '240 ml · 500 ml',
      about: 'Lava autos que limpa e deposita uma camada protetora de SiO2 na mesma etapa. Proteção de até 4 meses.',
      how: ['Pré-lavagem.', 'Diluir (canhão de espuma ou balde).', 'Lavar sem deixar secar.', 'Enxaguar bem e secar.'],
      dil: 'Canhão: 50 a 150 ml por litro · Balde: 1:20 a 1:100', tags: ['2 em 1', 'Até 4 meses'],
      acc: 'Aplicado aqui com o canhão Snow Foam Pro (acessório Vonixx)',
      tool: 'foam', toolLabel: 'Canhão Snow Foam Pro', r: 0.115, fx: 'foam',
      act: [{ t: 1, d: [0, 0, 1.5, 0] }, { t: 0, d: [0, -0.12, 0, 0] }, { t: 3, d: [0, 0, 0.1, 0] }],
      coverZone: 'body', step: 1
    },
    {
      id: 'hydroxfast', slug: 'hydrox-fast', name: 'HYDROX FAST', kind: 'Coating cerâmico hidrorreativo', cat: 'Proteção',
      img: 'hydrox-fast.webp', sizes: '500 ml',
      about: 'Coating cerâmico hidrorreativo, pronto uso, ativado pela água. Até 10 meses de proteção na pintura.',
      how: ['Lavar o veículo.', 'Com o carro molhado e a pintura fria, pulverizar sem deixar secar.', 'Enxaguar com alta pressão para ativar.', 'Secar o veículo.'],
      dil: 'Pronto uso', tags: ['Até 10 meses', 'Pronto uso'],
      need: 'wet', needMsg: 'O HYDROX FAST é aplicado com o carro molhado e a pintura fria. Enxágue o carro antes.',
      tool: 'spray', toolLabel: 'Pulverizador', r: 0.085, fx: 'spray',
      act: [{ t: 3, d: [0, 0, 1.1, 0], m: [2, 1, 0] }],
      coverZone: 'body', step: 9
    }
  ];
  P.forEach(p => { p.url = SITE + p.slug + '/'; });

  const STEPS = [
    { n: 1, name: 'Espuma ativa', hint: 'Cubra o carro com espuma V-FLOC e deixe agir.', ids: ['vfloc'] },
    { n: 2, name: 'Enxágue', hint: 'Remova a espuma com o jato da lavadora.', ids: ['jet'] },
    { n: 3, name: 'Piche e resíduos', hint: 'STRIKE nos pontos escuros de piche.', ids: ['strike'] },
    { n: 4, name: 'Descontaminação ferrosa', hint: 'IZER: espere a cor roxa e enxágue.', ids: ['izer'] },
    { n: 5, name: 'Lavagem', hint: 'V-MOL com a luva, de cima para baixo.', ids: ['vmol'] },
    { n: 6, name: 'Argila', hint: 'V-LUB e a Luva Clay Bar deixam a pintura lisa.', ids: ['vlub'] },
    { n: 7, name: 'Secagem', hint: 'Enxágue e seque com a toalha de microfibra.', ids: ['towel'] },
    { n: 8, name: 'Polimento (opcional)', hint: 'V-POLISH remove microrriscos.', ids: ['vpolish'], opt: true },
    { n: 9, name: 'Proteção', hint: 'Escolha NATIVE, V80 ou HYDROX PRO.', ids: ['native', 'v80', 'hydrox'] },
    { n: 10, name: 'Vidros', hint: 'GLAZY nos vidros.', ids: ['glazy'] },
    { n: 11, name: 'Pneus e plásticos', hint: 'DELET para limpar, SHINY ou RESTAURAX para acabar.', ids: ['delet', 'shiny', 'restaurax'] }
  ];

  /* cores de pintura do conceito (nomes genericos; "Original" mantem a textura do modelo 3D) */
  const COLORS = [
    { code: 'orig', name: 'Azul original do modelo', hex: null, sw: '#3b8597' },
    { code: 'verm', name: 'Vermelho', hex: '#9c1418' },
    { code: 'bran', name: 'Branco', hex: '#e4e1d6' },
    { code: 'pret', name: 'Preto', hex: '#141518' },
    { code: 'bege', name: 'Bege', hex: '#c9ae82' },
    { code: 'verd', name: 'Verde', hex: '#2c5a3e' },
    { code: 'amar', name: 'Amarelo', hex: '#dcae1c' }
  ];
  const FOOT = 'Conceito de design, sem vínculo oficial com a Vonixx nem com a Volkswagen. Marcas e imagens pertencem aos titulares.';
  const CREDIT = 'Modelo 3D “Beetle/Fusca (Version 1)” por soujagah (Sketchfab), licença CC BY 4.0.';
  return { P, STEPS, COLORS, FOOT, CREDIT, byId: Object.fromEntries(P.map(p => [p.id, p])) };
})();

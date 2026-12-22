with groups(g,category,names,types,base,descs) as (values
 (0,'مطاعم',array['سفرة وونس','حكاية طاسة','بيت الزعتر','باب الفرن','لمة وملح','رشة فلفل','لقمة وسعادة','طبق وحكاية','فرن الحارة','مائدة نور'],array['أكل شرقي','مشويات','معجنات','أكل بيتي','برجر'],'restaurant',array['أطباق شرقية ولمّة دافية على سفرة مليانة حكايات.','نكهات مشوية ومقبلات خفيفة في جو مريح.','وصفات بسيطة وأكل طازة يناسب خروجة العيلة.']),
 (1,'كافيهات',array['بن وورد','ركن القهوة','مزاج الصبح','فنجان وحكاية','سحابة بن','قهوة ع الماشي','رواق','رشة قرفة','البلكونة','كوب وكتاب'],array['قهوة مختصة','حلويات','كوفي شوب','فطور'],'cafe',array['قهوة على رواقة ومساحة حلوة للّمة والكلام.','مشروبات دافية وحلويات تخلي اليوم ألطف.','ركن هادي لمشروبك المفضل وقعدة مع صحابك.']),
 (2,'ترفيه',array['فاصل ولعب','دائرة المرح','ألوان تايم','حدوتة لاند','نقطة لعب','كوكب صغير','جولة وضحكة','مساحة فرح','يوم مختلف','لعبة ولمّة'],array['ألعاب','أنشطة عائلية','تجارب','ألعاب جماعية'],'fun',array['وقت مليان ضحك وأنشطة بسيطة لكل الصحاب.','خروجة مختلفة فيها لعب ولمّة للعيلة.','مساحة خفيفة لتجربة حاجة جديدة وذكريات حلوة.'])
), entries as (select *,g*10+i+1 as id from groups cross join generate_series(0,9) i), shaped as (
 select id,jsonb_build_object('id',id,'name',names[i+1],'english','Illustrative example '||id,'category',category,'subtype',types[(i%array_length(types,1))+1], 'area','منطقة تجريبية','address','شارع توضيحي '||(i+1)||'، شبين الكوم',
 'image','/images/'||base||case when i%3=0 then '' else '-'||(i%3+1) end||'.webp',
 'gallery',(select jsonb_agg('/images/'||base||case when (i+x)%3=0 then '' else '-'||((i+x)%3+1) end||'.webp' order by x) from generate_series(0,2) x),
 'description',descs[(i%3)+1],'lat',30.5574+(i%5)*0.001,'lng',31.0101+g*0.001,'rating',4+(i%9)*0.1,'reviews',12+i*7,
 'hours',case when i%2=1 then 'يوميًا، ١٠ صباحًا – ١١ مساءً' else 'يوميًا، ١٢ ظهرًا – ١٢ منتصف الليل' end,
 'offer',case when i%2=0 then 'خصم توضيحي ١٥٪ على اختيارات محددة' else 'مشروب توضيحي مع الطلب' end,'features',jsonb_build_array('مناسب للعائلات','واي فاي','جلسات داخلية')) as details from entries
) insert into yn_test.demo_places(id,details) select id,details from shaped;

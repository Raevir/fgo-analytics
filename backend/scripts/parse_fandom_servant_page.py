from get_html import download_html, load_html, update_servant_images, update_skill_images
from handle_json import update_servant_json, update_servant_traits_json, update_noble_phantasm_json, update_noble_phantasm_traits_json, update_skills_json
from traits_resolver import StringResolver
import re
import os
from handle_json import load_json_file, NOBLE_PHANTASMS_FILE


def extract_servant_info(soup, input_data=True):
    """
    Extract servant information from the page
    """

    # External ID
    id_table = soup.find('table', class_='closetable')
    external_id = 0
    if id_table:
        id_td = id_table.find('td', style='width:50%;')
        if id_td:
            id_text = id_td.get_text(strip=False)
            id_text = re.sub(r'\s+', ' ', id_text).strip()
            id_match = re.search(r'ID:\s*(\d+)', id_text)
            if id_match:
                external_id = int(id_match.group(1))
    
    # English Name
    name_en_elem = soup.find('p', class_='ServantInfoName')
    name_en = ''
    if name_en_elem:
        name_en = name_en_elem.get_text(strip=False)
        name_en = re.sub(r'\s+', ' ', name_en).strip()
        if ';' in name_en:
            name_en = name_en.split(';')[0]
    
    # Japanese Name
    name_jp = ''
    if id_table:
        jp_name_td = id_table.find('td', colspan=2)
        if jp_name_td:
            jp_name_span = jp_name_td.find_next('span', lang='jp')
            if jp_name_span:
                name_jp = jp_name_span.get_text(strip=False)
                name_jp = re.sub(r'\s+', ' ', name_jp).strip()
                if ';' in name_jp:
                    name_jp = name_jp.split(';')[0]
    
    # Class
    class_div = soup.find('div', class_='ServantInfoClass')
    ser_class = ''
    if class_div and input_data:
        class_a = class_div.find('a')
        if class_a:
            class_name = class_a.get('title', '')
            ser_class = class_name.upper()
            ser_class = ser_class.replace(' ', '_')
    
    # Rarity
    stars_div = soup.find('div', class_='ServantInfoStars')
    rarity = 0
    if stars_div and input_data:
        stars_span = stars_div.find('span', class_='rarity_star')
        if stars_span:
            star_count = stars_span.get_text().count('★')
            rarity = star_count

    # Traits
    traits = []
    attributes_a = soup.find('a', title="Attributes")
    if attributes_a and input_data:
        attributes_td = attributes_a.find_parent('td')
        if attributes_td:
            attributes = attributes_td.get_text(strip=False)
            attributes = re.sub(r'\s+', ' ', attributes).strip()
            attributes = attributes.replace('Attribute: ', '')

            if '・' in attributes:
                attributes = attributes.split('・')
            else:
                attributes = [attributes]

            traits.extend(attributes)

    alignments_a = soup.find('a', title='Alignments')
    if alignments_a and input_data:
        alignments_td = alignments_a.find_parent('td')
        if alignments_td:
            alignments = alignments_td.get_text(strip=False)
            alignments = re.sub(r'\s+', ' ', alignments).strip()
            alignments = alignments.replace('Alignments: ', '')

            if '・' in alignments:
                alignments = alignments.split('・')
            else:
                alignments = [alignments]

            traits.extend(alignments)

            gender_td = alignments_td.find_next('td')

            if gender_td:
                gender = gender_td.get_text(strip=False)
                gender = re.sub(r'\s+', ' ', gender).strip()
                gender = gender.replace('Gender: ', '')

                if '・' in gender:
                    gender = gender.split('・')
                else:
                    gender = [gender]

                traits.extend(gender)

                traits_td = gender_td.find_next('td')

                if traits_td:
                    b_traits = traits_td.get_text(strip=False)
                    b_traits = re.sub(r'\s+', ' ', b_traits).strip()
                    b_traits = b_traits.replace('Traits: ', '')
                    b_traits = b_traits.replace('Basic ', '')
                    b_traits = b_traits.replace('Servant', '')

                    if '・' in b_traits:
                        b_traits = b_traits.split('・')
                    elif ', ' in b_traits:
                        b_traits = b_traits.split(', ')
                    else:
                        b_traits = [b_traits]
                    
                    b_traits = [s.strip() for s in b_traits if s.strip()]
                    b_traits = ['new_value' if s == 'old_value' else s for s in b_traits]

                    traits.extend(b_traits)

                resolver = StringResolver('jsons/traits.json')
                print("Resolving traits...")
                results = resolver.resolve_strings(traits, auto_append_new=False)
                print("\nStarting interactive approval...")
                traits = resolver.apply_changes(results)
                print(f"\nFinal updated list: {traits}")
    
    # Extract portrait URL
    tabber_div = soup.find('div', class_='pi-image-collection wds-tabber')
    icon_url = ''
    portrait_url = ''
    if tabber_div and input_data:
        tab_contents = tabber_div.find_all('div', class_='wds-tab__content')
        
        stages = []
        for i, tab in enumerate(tab_contents):
            figure = tab.find('figure', class_='pi-image')
            if figure:
                a_tag = figure.find('a', class_='image-thumbnail')
                if a_tag and a_tag.get('title'):
                    title = a_tag['title']
                    # Extract stage number from title
                    stage_match = re.search(r'(Stage|Costume)\s*(\d+)', title)
                    if stage_match:
                        stages.append((f"{title[0]}{title[-1]}", f"{title[0]}{title[-1]} - {title}", a_tag['href']))

        if stages:
            stages.sort()
            print("\nAvailable stages:")
            for index, display_name, _ in stages:
                print(f"  {display_name}")
            
            # Get user input
            try:
                found = False
                while not found:
                    selected_num = input(f"\nEnter dress code for {name_en}/{name_jp}: ").upper()
                    # Find the selected stage
                    for index, display_name, url in stages:
                        if index == selected_num:
                            found = True
                            dress_code = index if 'S' not in index else index.replace('S', 'A')
                            icon_url = f"https://fategrandorder.fandom.com/wiki/Fate/Grand_Order_Wikia?file=S{external_id}{dress_code}IconRaw.webp"
                            portrait_url = url.split(".webp")[0] + ".webp"

            except (ValueError, EOFError):
                pass

    if external_id or name_en or name_jp or ser_class or rarity or portrait_url or icon_url or traits:
        return {
            'external_id': external_id,
            'name_en': name_en,
            'name_jp': name_jp,
            'class': ser_class,
            'rarity': rarity,
            'icon_url': icon_url,
            'portrait_url': portrait_url,
            'traits': traits
        }

def extract_active_skills(soup):
    """
    Extract active skills from HTML content
    Returns list of skills with img, name, ,description and cooldown
    """
    
    active_skills_span = soup.find('span', id='Active_Skills')
    if not active_skills_span:
        print("Active Skills section not found")
        return []
    
    active_skills_header = active_skills_span.find_parent('h2')
    if not active_skills_header:
        print("Active Skills section not found")
        return []

    # Find the tabber container that holds all the skills
    tabber = active_skills_header.find_next_sibling('div', class_='wds-tabber')
    if not tabber:
        print("Skills tabber not found")
        return []
    
    skills = []
    
    # Find all tab content sections (each skill is in a separate tab)
    skill_tabs = tabber.find_all('div', class_=lambda x: x and 'wds-tab__content' in x)
    old_img_src = None
    for tab in skill_tabs:
        # Find the main skill table (second table in the tab)
        tables = tab.find_all('table', class_='wikitable')
        if len(tables) < 2:
            return None
        
        skill_table = tables[1]  # The second table contains the skill details
        
        # Extract image
        img_tag = skill_table.find('img')
        img_src = ""
        if img_tag:
            # Get the data-src attribute which contains the actual image URL
            img_src = img_tag.get('data-src', '')
            if img_src:
                img_src = img_src.split(".webp")[0] + ".webp"

        if img_src == old_img_src:
            continue

        old_img_src = img_src
        
        # Extract skill name
        name_cell = skill_table.find('td', colspan="10")
        skill_name = ""
        if name_cell:
            # Get text content and clean it up
            div_content = name_cell.find('div')
            if div_content:
                # Remove any HTML tags from the name, keep only text
                skill_name = div_content.get_text(strip=False)
            else:
                skill_name = name_cell.get_text(strip=False)
            
            skill_name = re.sub(r'\s+', ' ', skill_name).strip()
            
        # Extract skill description
        desc_cell = skill_table.find('td', style="padding:15px;")
        skill_desc = ""
        if desc_cell:
            # Replace <br> tags with "\n"
            for br in desc_cell.find_all('br'):
                br.replace_with("\n")
            
            # Get text and clean it up
            skill_desc = desc_cell.get_text(strip=False)
            
            # Clean up extra whitespace but preserve the newlines we added
            skill_desc = re.sub(r'\n\s+', '\n', skill_desc)  # Remove spaces after newlines
            skill_desc = re.sub(r'\s+\n', '\n', skill_desc)  # Remove spaces before newlines
            skill_desc = skill_desc.strip()
        
        # Extract cooldown
        cooldown_cell = skill_table.find_all('tr', style="font-size:85%;")[-1]
        cooldown = 0
        if cooldown_cell:
            # Look for the row that has "Cooldown" in it
            th = cooldown_cell.find('th')
            if th and 'Cooldown' in th.get_text():
                # Find all td elements in this row
                td_elements = cooldown_cell.find_all('td')
                if td_elements:
                    # Get the last td element and extract its text
                    last_td = td_elements[-1]
                    cooldown_text = last_td.get_text(strip=False)
                    cooldown_text = re.sub(r'\s+', ' ', cooldown_text).strip()
                    # Try to convert to integer, return as string if fails
                    try:
                        cooldown = cooldown_text
                    except ValueError:
                        cooldown = cooldown_text

        if img_src or skill_name or skill_desc or cooldown:
            skills.append({
                'img': img_src,
                'name': skill_name,
                'desc': skill_desc,
                'cooldown': cooldown
            })
            if len(skills) == 3:
                break        
    
    return skills

def extract_passive_skills(soup):
    """
    Extract passive skills from HTML content
    Returns list of skills with img, name, and description
    """

    
    passive_skills_span = soup.find('span', id='Passive_Skills')
    if not passive_skills_span:
        print("Passive Skills section not found")
        return []
    
    passive_skills_header = passive_skills_span.find_parent('h2')
    if not passive_skills_header:
        print("Passive Skills section not found")
        return []

    table = passive_skills_header.find_next_sibling('table', class_='wikitable')
    if not table:
        print("Skills table not found")
        return []
    
    passives = []
    rows = table.find_all('tr')
    
    i = 0
    while i < len(rows):
        row = rows[i]
        
        # Check if this row has the skill structure (th with rowspan=2)
        th = row.find('th', rowspan="2")
        if th:
            # This is the first row of a skill pair
            tds = row.find_all('td')
            if len(tds) >= 2:
                # Extract image from first td
                img_tag = tds[0].find('img')
                img_url = ""
                if img_tag:
                    img_src = img_tag.get('data-src', '')
                    img_url = img_src.split('.webp')[0] + '.webp' if img_src else ""
                
                # Extract name from second td
                skill_name_td = tds[1]
                skill_name = skill_name_td.get_text(strip=False)
                skill_name = re.sub(r'\s+', ' ', skill_name).strip()
                
                # Move to next row for description
                i += 1
                if i < len(rows):
                    desc_row = rows[i]
                    desc_td = desc_row.find('td', colspan="2")
                    skill_desc = ""
                    if desc_td:
                        # Replace <br> with \n
                        for br in desc_td.find_all('br'):
                            br.replace_with("\n")
                        skill_desc = desc_td.get_text(strip=False)
                        skill_desc = re.sub(r'\s+', ' ', skill_desc).strip()
                    
                    passives.append({
                        'img': img_url,
                        'name': skill_name,
                        'desc': skill_desc
                    })
        
        i += 1
    
    return passives

def extract_noble_phantasm(soup):
    """Extract noble phantasm information from the page"""


    noble_phantasm_span = soup.find('span', id='Noble_Phantasm')
    if not noble_phantasm_span:
        print("Noble Phantasm section not found")
        return []
    
    noble_phantasm_header = noble_phantasm_span.find_parent('h2')
    if not noble_phantasm_header:
        print("Noble Phantasm section not found")
        return []

    noble_phantasm_tabber = noble_phantasm_header.find_next_sibling('div', class_='wds-tabber')
    if not noble_phantasm_tabber:
        print("Noble Phantasm tabber not found")
        return []
    
    table = noble_phantasm_tabber.find_next('table', class_='wikitable', style='text-align: center; width: 100%;')
    if not table:
        print("Noble Phantasm table not found")
        return []

    # English Name
    name_en_elem = table.find('caption')
    name_en = ''
    if name_en_elem:
        p_tags = name_en_elem.find_all('p')
        if p_tags:
            content_elem = p_tags[-1]
        else:
            content_elem = name_en_elem
        
        b_tags = content_elem.find_all('b')
        if b_tags:
            name_parts = []
            for b_tag in b_tags:
                text = b_tag.get_text(strip=False)
                text = re.sub(r'\s+', ' ', text).strip()
                if text:
                    name_parts.append(text)
            name_en = '\n'.join(name_parts)
        else:
            name_en = name_en_elem.get_text(strip=False)
            name_en = re.sub(r'\s+', ' ', name_en).strip()
    
    # Description
    effect_elem = table.find('td', style='width: 500px; height: 100%;font-size:0.86em;')
    effect = ''
    if effect_elem:
        effect = effect_elem.get_text(strip=False)
        effect = re.sub(r'\s+', ' ', effect).strip()

    overcharge_elem = table.find('td', class_='Nptable-ocbody')
    overcharge = ''
    if overcharge_elem:
        overcharge = overcharge_elem.get_text(strip=False)
        overcharge = re.sub(r'\s+', ' ', overcharge).strip()

    # Traits
    traits = []
    cart_type_elem = table.find('th', rowspan=4)
    if cart_type_elem:
        card_type = cart_type_elem.get("class", [])[0].split('-')[1].capitalize()
        traits.append(card_type)

    targets_elem = table.find('td', colspan=4)
    if targets_elem:
        targets = targets_elem.get_text(strip=False)
        if 'unit' in targets.lower():
            traits.append('Single Target')
        elif 'support' in targets.lower():
            traits.append('Support')
        else:
            traits.append('Area of Effect')

    if name_en or (effect and overcharge) or traits:
        return {
            'name': name_en,
            'desc': f'{effect}\n{overcharge}',
            'traits': traits
        }
    
    return None

def save_servant_data_to_json(html_url=None, html_file=None):
    if html_url:
        soup = download_html(html_url, folder='htmls/fandom/')
    elif html_file:
        soup = load_html(html_file)
    else:
        return None

    servant = extract_servant_info(soup, input_data=True)
    if servant:
        servant = update_servant_images(servant)
        update_servant_json(servant)
        update_servant_traits_json(servant['external_id'], servant.get('traits', []))
        print(f"Servant informations:\n")

        print(f"  External ID: {servant['external_id']}")
        print(f"  Name EN: {servant['name_en']}")
        print(f"  Name JP: {servant['name_jp']}")
        print(f"  Class: {servant['class']}")
        print(f"  Rarity: {servant['rarity']}")
        print(f"  Icon: {servant['icon_url']}")
        print(f"  Portrait: {servant['portrait_url']}")
        print(f"  Traits: {servant['traits']}")
        print("-" * 80)
    else:
        print("Servant is None")


    active_skills = extract_active_skills(soup)
    if active_skills:
        active_skills = update_skill_images(active_skills)
        print(f"Found {len(active_skills)} active skills:\n")

        for i, skill in enumerate(active_skills, 1):
            print(f"Skill {i}:")
            print(f"  Cooldown: {skill['cooldown']}")
            print(f"  Image: {skill['img']}")
            print(f"  Name: {skill['name']}")
            print(f"  Description: {skill['desc']}")
            print("-" * 80)
    else:
        print("Active Skills are None")
    
    passive_skills = extract_passive_skills(soup)
    if passive_skills:
        passive_skills = update_skill_images(passive_skills)
        print(f"Found {len(passive_skills)} passive skills:\n")

        for i, skill in enumerate(passive_skills, 1):
            print(f"Skill {i}:")
            print(f"  Image: {skill['img']}")
            print(f"  Name: '{skill['name']}'")
            print(f"  Description: {skill['desc']}")
            print("-" * 80)
    else:
        print("Passive skills are None")
        

    if active_skills and passive_skills:
        update_skills_json(servant['external_id'], active_skills, passive_skills)

    noble_phantasm = extract_noble_phantasm(soup)
    if noble_phantasm:
        print(f"Noble phantasm informations:\n")

        print(f"  Name EN: {noble_phantasm['name']}")
        print(f"  Description: {noble_phantasm['desc']}")
        print(f"  Traits: {noble_phantasm['traits']}")
        print("-" * 80)

        update_noble_phantasm_json(servant['external_id'], noble_phantasm)
        update_noble_phantasm_traits_json(noble_phantasm['name'], noble_phantasm.get('traits', []))
    else:
        print("Noble Phantasm is None")

if __name__ == "__main__":
    html_files = os.listdir('htmls/fandom')
    print(f"Found {len(html_files)} html_filess")

    noble_phantasms = load_json_file(NOBLE_PHANTASMS_FILE)

    for i, html_file in enumerate(html_files, start=1):
        print(f"Processing file no. {i}/{len(html_files)}")
        save_servant_data_to_json(html_file=os.path.join('htmls', 'fandom', html_file))
        # soup = load_html(os.path.join('htmls', 'fandom', html_file))
        # servant = extract_servant_info(soup, input_data=False)
        # if not servant:
        #     continue

        # noble_phantasm = extract_noble_phantasm(soup)
        # if noble_phantasm:
        #     update_noble_phantasm_traits_json(noble_phantasm['name'], noble_phantasm.get('traits', []))
        #     # existing_index = -1
            # for i, np in enumerate(noble_phantasms):
            #     if np.get('servant_external_id') == servant['external_id']:
            #         existing_index = i
            #         break

            # if existing_index > 0:
            #     print("Updating")
            #     print(f"{noble_phantasms[existing_index]['name_en']} -> {noble_phantasm.get('name', '')}")
            #     np_update_entry = {
            #         'name_en': noble_phantasm.get('name', ''),
            #     }

            #     noble_phantasms[existing_index].update(np_update_entry)

            # else:
            #     print("Creating")
            #     np_create_entry = {
            #         'servant_external_id': servant['external_id'],
            #         'name_en': noble_phantasm.get('name', ''),
            #         'name_jp': '',
            #         'name_jp_furigana': None,
            #         'description_en': noble_phantasm.get('desc', ''),
            #         'description_jp': '',
            #         'description_jp_furigana': None,
            #         'level': 1,
            #         'upgrade': 0
            #     }

            #     noble_phantasms.append(np_create_entry)

            # save_json_file(NOBLE_PHANTASMS_FILE, noble_phantasms)

    html_url = r"" 
    save_servant_data_to_json(html_url=html_url)

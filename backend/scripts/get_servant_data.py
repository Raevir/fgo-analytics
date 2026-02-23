import os
import re
import time
import urllib.parse

from typing import Dict, List, TypeVar, Optional, Final, Callable
from dataclasses import dataclass, field

from bs4 import BeautifulSoup
from difflib import SequenceMatcher

from get_html import download_html, download_image, load_html, generate_file_name
from handle_json import load_json_file, save_json_file
from parse_fandom_servant_page import extract_servant_info, extract_noble_phantasm, extract_active_skills, extract_passive_skills

from pprint import pprint

@dataclass
class Trait:
    name_en: str
    name_jp: str
    type: str
    target: str

@dataclass
class NoblePhantasm:
    servant_external_id: int = 0
    name_en: str = ''
    name_jp: str = ''
    description_en: str = ''
    description_jp: str = ''
    level: int = 0
    upgrade: str = 0
    traits: List[str] = field(default_factory=list)

@dataclass
class Skill:
    servant_external_id: int = 0
    name_en: str = ''
    name_jp: str = ''
    description_en: str = ''
    description_jp: str = ''
    position: int = 0
    cooldown: int = 0
    level: int = 1
    upgrade: int = 0
    icon_url: str = ''
    traits: List[str] = field(default_factory=list)

@dataclass
class Servant:
    external_id: int = 0
    name_en: str = ""
    name_jp: str = ""
    cls: str = ""
    rarity: int = 0
    bond_level: int = 0
    bond_exp: int = 0
    bond_craft_essence: int = 1
    level: int = 0
    icon_url: str = ""
    portrait_url: str = ""
    traits: List[str] = field(default_factory=list)


class FGOServantScrapper:
    """
    Manages FGO servant data retrieval from Fandom wiki.
    
    This class provides a clean interface for downloading and parsing
    servant data from the Fate/Grand Order Fandom wiki.
    """
    T = TypeVar('T')
    
    CLASS_MATRIX: Final[Dict[str, str]] = {
        'セイバー': 'SABER',
        'アーチャー': 'ARCHER',
        'ランサー': 'LANCER',
        'ライダー': 'RIDER',
        'キャスター': 'CASTER',
        'アサシン': 'ASSASSIN',
        'バーサーカー': 'BERSERKER',
        'ルーラー': 'RULER',
        'アヴェンジャー': 'AVENGER',
        'アルターエゴ': 'ALTER_EGO',
        'ムーンキャンサー': 'MOON_CANCER',
        'フォーリナー': 'FOREIGNER',
        'プリテンダー': 'PRETENDER',
        'ビースト': 'BEAST',
        'シールダー': 'SHIELDER',
    }

    JSON_FOLDER = 'jsons/'
    SERVANTS_JSON_FILE = JSON_FOLDER + 'servants.json'
    SERVANTS_TRAITS_JSON_FILE = JSON_FOLDER + 'servants_traits.json'
    SKILLS_JSON_FILE = JSON_FOLDER + 'skills.json'
    TRAITS_JSON_FILE = JSON_FOLDER + 'traits.json'
    NOBLE_PHANTASMS_JSON_FILE = JSON_FOLDER + 'noble_phantasms.json'
    NOBLE_PHANTASMS_TRAITS_JSON_FILE = JSON_FOLDER + 'noble_phantasms_traits.json'

    FGO_FANDOM_BASE_URL: Final[str] = "https://fategrandorder.fandom.com/wiki"
    APPMEDIA_BASE_URL: Final[str] = "https://appmedia.jp"
    APPMEDIA_LIST_URL: Final[str] = APPMEDIA_BASE_URL + "/fategrandorder/3569536"
    DEFAULT_SIMILARITY_THRESHOLD: Final[float] = 0.0

    HTMLS_FOLDER = "htmls"
    FANDOM_HTMLS_FOLDER = HTMLS_FOLDER + "/fandom" 
    APPMEDIA_HTMLS_FOLDER = HTMLS_FOLDER + "/appmedia" 

    def __init__(self):
        """
        Initialize the FGO Data Manager.
        """
        self.servant = Servant()
        self.noble_phantasm = NoblePhantasm()
        self.skills: List[Skill] = []
        self.to_redownload = True

    def run_interactive_workflow(self):
        """
        Run the complete interactive workflow: select class -> select servant -> download.
        
        Returns:
            BeautifulSoup object of the selected servant's page, or None if failed
        """
        fandom_class_soup = self._get_fandom_class_page_interactive()
        if not fandom_class_soup:
            raise Exception("Failed to get fandom class page.")
        
        fandom_servant_soup = self._get_fandom_servant_page_interactive(fandom_class_soup)
        if not fandom_servant_soup:
            raise Exception("Failed to get fandom servant_page")
        
        self._extract_servant_fandom(fandom_servant_soup)

        appmedia_servant_list_soup = self._file_redownloader(
            file_url=self.APPMEDIA_LIST_URL,
            file_folder=self.HTMLS_FOLDER,
            file_type="Appmedia servant list"
        )
        if not appmedia_servant_list_soup:
            raise Exception("Failed to get appmedia list page.")
        
        appmedia_servant_soup = self._get_appmedia_servant_page_interactive(appmedia_servant_list_soup)
        if not appmedia_servant_soup:
            raise Exception("Failed to get appmedia servant_page")
        
        self._extract_servant_appmedia(appmedia_servant_soup)

        self._download_images()

        self._append_jsons()

        pprint(self.servant)
        pprint(self.noble_phantasm)
        pprint(self.skills)


    def _download_images(self):
        for i, skill in enumerate(self.skills):
          self.skills[i].icon_url = download_image(
              image_url=skill.icon_url,
              dest_folder='../public/icons/skill'
          )

        self.servant.icon_url = download_image(
            image_url=self.servant.icon_url,
            dest_folder='../public/icons/servant'
        )

        self.servant.portrait_url = download_image(
            image_url=self.servant.portrait_url,
            dest_folder='../public/portraits/servant'
        )

    def  _append_jsons(self):
        self._update_servant_json()
        self._update_servant_traits_json()
        self._update_skills_json()
        self._update_noble_phantasm_json()
        self._update_noble_phantasm_traits_json()
        return
    
    def _get_fandom_class_page_interactive(self) -> Optional[BeautifulSoup]:
        """
        Interactive class selection and download.
        
        Returns:
            BeautifulSoup object of the class page, or None if failed
        """

        class_list = list(self.CLASS_MATRIX.values())
        selected_class = self._input_prompt_integer_choice(
            prompt="Select servant's class",
            list_description="Available servant classes:",
            choices_list=class_list
        )
        class_url = f"{self.FGO_FANDOM_BASE_URL}/{selected_class.title()}"

        return self._file_redownloader(
            file_url=class_url,
            file_folder=self.HTMLS_FOLDER,
            file_type="Class"
        )

    def _get_fandom_servant_page_interactive(self, class_html: BeautifulSoup) -> Optional[BeautifulSoup]:
        """
        Interactive servant selection from class page.
        
        Args:
            class_html: BeautifulSoup object of the class page
            
        Returns:
            BeautifulSoup object of the servant page, or None if failed
        """
        available_servants = self._extract_available_servants_fandom(class_html)
        if not available_servants:
            print("No servants found in the class page.")
            return None
        
        selected_servant = self._prompt_servant_selection(available_servants)
        if not selected_servant:
            return None
        
        servant_url = f"{self.FGO_FANDOM_BASE_URL}/{selected_servant}"

        return self._file_redownloader(
            file_url=servant_url,
            file_folder=self.FANDOM_HTMLS_FOLDER,
            file_type="Fandom servant"
        )

    def _get_appmedia_servant_page_interactive(self, class_html: BeautifulSoup) -> Optional[BeautifulSoup]:
        """
        Interactive servant selection from servant list page.
        
        Args:
            class_html: BeautifulSoup object of the class page
            
        Returns:
            BeautifulSoup object of the servant page, or None if failed
        """
        available_servants = self._extract_available_servants_appmedia(class_html)
        if not available_servants:
            print("No servants found in the servant list page.")
            return None
        
        servant_href = self._prompt_servant_selection(available_servants, input_servant=self.servant.name_jp)
        if not servant_href:
            return None
        
        servant_url = f"{self.APPMEDIA_BASE_URL}{servant_href}"

        return self._file_redownloader(
            file_url=servant_url,
            file_folder=self.APPMEDIA_HTMLS_FOLDER,
            file_type="Appmedia servant"
        )

    def _extract_available_servants_fandom(self, parsed_html: BeautifulSoup) -> Dict[str, str]:
        """
        Extract available servants from class page HTML.
        
        Args:
            parsed_html: BeautifulSoup object of class page
            
        Returns:
            Dictionary mapping href to servant names
        """
        available_servants = []
        visited_hrefs = []
        try:
            tables = parsed_html.find_all('table', class_='wikitable')
            if not tables:
                return available_servants
            
            id_table = tables[-1]
            
            for td in id_table.find_all('td'):
                a_elem = td.find('a')
                if a_elem and a_elem.has_attr('href'):
                    href = a_elem['href']
                    if href not in available_servants:
                        href_decoded = urllib.parse.unquote(href)
                        if href_decoded.startswith('/wiki/'):
                            name_part = href_decoded[6:]
                            if name_part not in visited_hrefs:
                                visited_hrefs.append(name_part)
                                cleaned_name = name_part.replace('_', ' ').replace('(', '').replace(')', '').strip()
                                available_servants.append({
                                    'href': name_part,
                                    'name': cleaned_name
                                })
        
        except Exception as e:
            print(f"Error extracting servants: {e}")
        
        return available_servants

    def _extract_servant_fandom(self, parsed_html: BeautifulSoup):
        print("Extracting fandom servant")
        servant_result = extract_servant_info(parsed_html)
        if servant_result:
            self.servant.external_id = servant_result['external_id']
            self.servant.name_en = servant_result['name_en']
            self.servant.name_jp = servant_result['name_jp']
            self.servant.cls = servant_result['class']
            self.servant.rarity = servant_result['rarity']
            self.servant.icon_url = servant_result['icon_url']
            self.servant.portrait_url = servant_result['portrait_url']
            self.servant.traits = servant_result['traits']
        else:
            print("Servant not found")

        np_result = extract_noble_phantasm(parsed_html)
        if np_result:
            self.noble_phantasm.servant_external_id = servant_result['external_id']
            self.noble_phantasm.name_en = np_result['name']
            self.noble_phantasm.description_en = np_result['desc']
            self.noble_phantasm.traits = np_result['traits']
        else:
            print("Noble Phantasm not found")

        active_skills_results = extract_active_skills(parsed_html)
        if active_skills_results:
            for i, active_skill in enumerate(active_skills_results):
                print(active_skill)
                skill = Skill()
                skill.servant_external_id = self.servant.external_id
                skill.name_en = active_skill['name']
                skill.description_en = active_skill['desc']
                skill.cooldown = int(active_skill['cooldown']) if str(active_skill['cooldown']).isdigit() else 0
                skill.icon_url = active_skill['img']
                skill.position = i + 1

                self.skills.append(skill)
        else:
            print("Active skills not found")

        passive_skills_results = extract_passive_skills(parsed_html)
        if passive_skills_results:
            for passive_skill in passive_skills_results:
                skill = Skill()
                skill.servant_external_id = self.servant.external_id
                skill.name_en = passive_skill['name']
                skill.description_en = passive_skill['desc']
                skill.icon_url = passive_skill['img']

                self.skills.append(skill)
        else:
            print("Passive skills not found")

    def _extract_available_servants_appmedia(self, parsed_html: BeautifulSoup) -> Dict[str, str]:
        """
        Extract available servants from servant list page HTML.
        
        Args:
            parsed_html: BeautifulSoup object of class page
            
        Returns:
            Dictionary mapping href to servant names
        """
        tab_contents = parsed_html.find('div', class_='tab_contents')
        
        appmedia_servants_data = []
        visited_hrefs = []
        print(self.servant.cls)
        for servant in tab_contents.find_all('li'):
            class_type = servant.get('data-class_2', '')
            if self.CLASS_MATRIX[class_type] != self.servant.cls:
                continue

            a_elem = servant.find('a')
            href = ''
            if a_elem:
                href = a_elem.get('href')


            name_tag = servant.find('a')
            name_jp = ''
            if name_tag:
                name = name_tag.get_text(strip=True)
                if name:
                    name_jp = name
            

            if href not in visited_hrefs:
                visited_hrefs.append(href)
                appmedia_servants_data.append({
                    'href': href,
                    'name': name_jp
                })
                
        return appmedia_servants_data
    
    def _extract_servant_appmedia(self, parsed_html: BeautifulSoup):
        print("Extracting appmedia servant")
        skill_np_tables = parsed_html.find_all('table', class_='skill_np')
        if skill_np_tables and len(skill_np_tables) > 0:
            skill_np_table = skill_np_tables[-1]

            skills_to_update = []
            noble_phantasm_to_update = None
            for tr in skill_np_table.find_all('tr'):
                first_th = tr.find('th')
                first_td = tr.find('td')
                if first_th and first_td:
                    first_th_text = first_th.get_text(strip=True)

                    first_td_string = str(first_td)

                    name_jp = None
                    first_span = first_td.find('span')
                    if first_span:
                        name_jp = first_span.get_text(strip=True)

                    td_html = None
                    br_match = re.search(r'<br/?>', first_td_string)

                    if br_match:
                        br_index = br_match.start()
                        br_length = br_match.end() - br_match.start()
                        html_after_br = first_td_string[br_index + br_length:].strip()

                        if html_after_br.endswith('</td>'):
                            td_html = html_after_br[:-5].strip()
                            
                    
                    if td_html is None or name_jp is None:
                        continue

                    if '宝具' in first_th_text:
                        desc_f = self._format_description(td_html)

                        noble_phantasm_to_update = {
                            'name_jp': name_jp,
                            'description_jp': desc_f
                        }

                    elif 'スキル' in first_th_text:
                        digits = re.findall(r'\d', first_th_text)
                        if digits:
                            skill_jp_index = digits[0]
                        else:
                            continue

                        desc_f = self._format_description(td_html)

                        skill_to_update = {
                            'position': int(skill_jp_index) if skill_jp_index.isdigit() else 0,
                            'name_jp': name_jp,
                            'description_jp': desc_f
                        }

                        skills_to_update.append(skill_to_update)

            if skills_to_update:
                for i, s_skill in enumerate(self.skills):
                    for u_skill in skills_to_update:
                        if u_skill['position'] == s_skill.position:
                            skill_jp_rank = s_skill.name_en.split(' ')[-1]
                            skill_en_rank = u_skill['name_jp'].split(' ')[-1]
                            if skill_jp_rank != skill_en_rank:
                                print(f'⚠️ Skill rank missmatch for {self.servant.external_id} {self.servant.name_en} {self.servant.name_jp}')
                                print("   Needs manual update")

                            self.skills[i].name_jp = u_skill['name_jp']
                            self.skills[i].description_jp = u_skill['description_jp']
                            break
            else:
                print('[Appmedia] no active skills to update')

            if noble_phantasm_to_update:
                self.noble_phantasm.name_jp = noble_phantasm_to_update['name_jp']
                self.noble_phantasm.description_jp = noble_phantasm_to_update['description_jp']
            else:
                print('[Appmedia] no noble phantasm to update')

        passives_skills_h3 = parsed_html.find('h3', string="クラススキル")
        if passives_skills_h3:
            passives_table = passives_skills_h3.find_next('table', class_='align_center_table')
            if passives_table:
                for tr in passives_table.find_all('tr'):
                    tds =  tr.find_all('td')
                    if len(tds) > 0:
                        skill_name_jp = tds[0].get_text()
                        skill_desc_html = self._format_description(tds[1].get_text())

                        if skill_name_jp and skill_desc_html:
                            skill_jp_rank = skill_name_jp.split(' ')[-1]
                            skill_jp_numbers = re.findall(r"[-+]?\d*\.\d+|\d+", skill_desc_html)
                            skill_jp_numbers = [float(num) for num in skill_jp_numbers]
                            skill_jp_numbers.sort()
                            for i, skill in enumerate(self.skills):
                                if skill.position != 0:
                                    continue
                                
                                skill_en_rank = skill.name_en.split(' ')[-1]
                                skill_en_numbers = re.findall(r"[-+]?\d*\.\d+|\d+", skill.description_en)
                                skill_en_numbers = [float(num) for num in skill_en_numbers]
                                skill_en_numbers.sort()

                                if skill_en_rank == skill_jp_rank and skill_en_numbers == skill_jp_numbers:
                                    print(f'Automatically matched:\n{skill.name_en} - {skill.description_en}\nwith: {skill_name_jp} - {skill_desc_html}\n\n')
                                    self.skills[i].name_jp = skill_name_jp
                                    self.skills[i].description_jp = skill_desc_html
                                    break
                            
                            else:
                                print(f'Manually matching {skill_name_jp} - {skill_desc_html}')
                                selected_skill = self._input_prompt_integer_choice(
                                    prompt=f"Select matchin skill:",
                                    list_description="Available skills:",
                                    choices_list=[skl for skl in self.skills if skl.position == 0],
                                    display_func=lambda skl: f"Name: {skl.name_en}\n      Desc: {skl.description_en}"
                                )

                                for i, skill in enumerate(self.skills):
                                    if skill == selected_skill:
                                        self.skills[i].name_jp = skill_name_jp
                                        self.skills[i].description_jp = skill_desc_html
                                        break


    def _prompt_servant_selection(self, available_servants: List[T], input_servant=None) -> Optional[str]:
        """
        Prompt user to select a servant from available matches.
        
        Args:
            available_servants: Dictionary of available servants
            
        Returns:
            Selected servant href, or None if cancelled
        """

        if not input_servant:
            servant_input = input("Input servant's name: ").strip()
        else:
            servant_input = input_servant
        
        if not servant_input:
            return None
        
        matches = self._find_similar_string(
            string_to_match=servant_input,
            objcts_list=available_servants,
            string_key='name'
        )
        
        if not matches:
            print("No similar servants found.")
            return None
        
        selected_servant = self._input_prompt_integer_choice(
            prompt="Select servant",
            list_description="Matching servants (best matches first):",
            choices_list=matches,
            reverse=True, 
            display_func=lambda cls: f"S: {cls['similarity']:.2f} - {cls['name']}"
        )

        return selected_servant['href']

    def _input_prompt_string(
        self,
        prompt: str,
        reattempt_prompt: str,
        valid_choices: List[str],
        skip: str, 
    ) -> bool:
        """
        Prompt user to an item from the list by its index (staring from 1).
        
        Args:
            `prompt`: Prompt when asked for user input
            `reattempt_prompt`: Prompt when invalid input
            `valid_choices`: List of valid inputs
            `skip`: string input to quit loop
            
        Returns:
            `True` if matched successfulyl or `False` when skipped
        """
        while True:
            choice = input(prompt).lower()
            if choice in valid_choices:
                return True
            elif choice == skip:
                return False
            else:
                print(reattempt_prompt)

    def _file_redownloader(
        self,
        file_url,
        file_folder,
        file_type
    ) -> BeautifulSoup:
        """
        Check if file exists and prompt user to redownload if self.to_redownload is True.
        
        Args:
            file_url: URL to download from
            file_folder: Folder to save the file in  
            file_type: File type for prompt
            
        Returns:
            `BeautifulSoup` of downloaded HTML content or loaded existing content
        """
        file_name = generate_file_name(file_url)
        file_path = os.path.join(file_folder, file_name)

        if os.path.exists(file_path):
            ti_m = os.path.getmtime(file_path)
            c_ti = time.ctime(ti_m)

            print(f"{file_type} file already exists, modified on {c_ti}")

            if self.to_redownload:
                valid_choice = self._input_prompt_string(
                    prompt="Redownload a new one? (y/n): ",
                    reattempt_prompt="Please enter 'y' or 'n'",
                    valid_choices=['y'],
                    skip='n'
                )

                if not valid_choice:
                    return load_html(file_path)

        return download_html(
            url=file_url,
            filename=file_name,
            folder=file_folder,
            force_download=True
        )
    
    def _input_prompt_integer_choice(
        self,
        prompt: str,
        list_description: str,
        choices_list: List[T],
        reverse: bool = False,
        display_func: Optional[Callable[[T], str]] = None
    ) -> T:
        """
        Prompt user to an item from the list by its index (staring from 1).
        
        Args:
            `prompt`: Prompt when asked for user input
            `list_descripton`: Message disaplay before listing avaliable choices
            `choices_list`: List to chose from
            `reverse`: if `True` displays the choices descending instead
            `display_func`: Optional function to format how each choice is displayed
        Returns:
            Selected item from the list or `None` if `choice == 0`
        """
        print(list_description)

        choices_list_len = len(choices_list)
        for i, cls in enumerate(choices_list, start=1):
            disaplay_integer = choices_list_len - i + 1 if reverse else i
            if display_func:
                display_text = display_func(cls)
            else:
                display_text = str(cls).replace('_', ' ')

            print(f"({disaplay_integer}) - {display_text}")

        while True:
            try:
                choice = int(input(f"{prompt} (0-{choices_list_len}) [0=None]:\n"))
                if choice == 0:
                    return None
                elif 1 <= choice <= choices_list_len:
                    list_index = choices_list_len - choice if reverse else choice - 1
                    return choices_list[list_index]
                else:
                    print(f"Integer out of range (1-{choices_list_len})")
                    
            except ValueError:
                print("Please enter a valid integer!")

    def _find_similar_string(
        self,
        string_to_match: str,
        objcts_list: List[T],
        string_key: str, 
        threshold: float = DEFAULT_SIMILARITY_THRESHOLD,
        auto_match: bool = False
    ) -> List[T] | T:
        """
        Find servants similar to the input name.
        
        Args:
            servant: Input servant name to match
            objcts_list: List of object to search through
            string_key: Key of string to be searched
            threshold: Minimum similarity threshold (0.0 to 1.0)
            auto_match: If True returns the best match only

        Returns:
            List of objects, sorted by similarity
        """
        if not string_to_match.strip():
            return []
        
        if not (0.0 <= threshold <= 1.0):
            threshold = self.DEFAULT_SIMILARITY_THRESHOLD
        
        matches = []
        
        for i, obj in enumerate(objcts_list):
            similarity = SequenceMatcher(None, string_to_match.lower(), obj[string_key].lower()).ratio()
            
            if similarity >= threshold:
                obj['similarity'] = similarity
                matches.append(obj)
        
        # Sort by similarity (best matches last)
        matches.sort(key=lambda x: x['similarity'], reverse=False)
        
        return matches[-1] if auto_match else matches

    def _format_description(self, desc: str) -> str:
        desc_f = re.sub(r'<a\b[^>]*>', ' ', desc, flags=re.DOTALL)
        desc_f = re.sub(r'</a\s*/?>', ' ', desc_f)
        desc_f = re.sub(r'\s*<br\s*/?>\s*', '\n', desc_f)
        desc_f = re.sub(r'/\d+〜', '/ ', desc_f)
        desc_f = re.sub(r'\(\d+〜', '(', desc_f)
        desc_f = re.sub(r'&[^&\s]*;', '', desc_f)
        return desc_f


    def _update_servant_json(self):
        """Update or append servant data to servants.json"""
        servants = load_json_file(self.SERVANTS_JSON_FILE)
        
        servant_entry= {
            'external_id': self.servant.external_id,
            'name_en': self.servant.name_en,
            'name_jp': self.servant.name_jp,
            'class': self.servant.cls,
            'rarity': self.servant.rarity,
            'bond_level': self.servant.bond_level,
            'bond_exp': self.servant.bond_exp,
            'bond_craft_essence': self.servant.bond_craft_essence,
            'level': self.servant.level,
            'icon_url': self.servant.icon_url,
            'portrait_url': self.servant.portrait_url
        }

        existing_index = -1
        for i, servant in enumerate(servants):
            if servant.get('external_id') == self.servant.external_id:
                existing_index = i
                break
        
        if existing_index >= 0:
            servants[existing_index].update(servant_entry)
            print(f"Updated servant {self.servant.external_id} in JSON")
        else:
            servants.append(servant_entry)
            print(f"Added new servant {self.servant.external_id} to JSON")
        
        save_json_file(self.SERVANTS_JSON_FILE, servants)

    def _update_servant_traits_json(self):
        """Update or append servants traits data"""
        
        servants_traits = load_json_file(self.SERVANTS_TRAITS_JSON_FILE)

        existing_index = -1
        for i, servants_trait in enumerate(servants_traits):
            if servants_trait.get('external_id') == self.servant.external_id:
                existing_index = i
                break
        
        servants_traits_entry = {
            'servant_external_id': self.servant.external_id,
            'trait_names': self.servant.traits
        }
        
        if existing_index >= 0:
            servants_traits[existing_index].update(servants_traits_entry)
            print(f"Updated servant traits for {self.servant.external_id} in JSON")
        else:
            servants_traits.append(servants_traits_entry)
            print(f"Added new servant traits for {self.servant.external_id} to JSON")

        save_json_file(self.SERVANTS_TRAITS_JSON_FILE, servants_traits)

    def _update_skills_json(self):
        """Update or append skills data to skills.json"""
        skills = load_json_file(self.SKILLS_JSON_FILE)
        
        # Remove existing skills for this servant
        skills = [skill for skill in skills if skill.get('servant_external_id') != self.servant.external_id]
        
        # Add active skills
        for i, skill in enumerate(self.skills):
            skill_entry = {
                'servant_external_id': self.servant.external_id,
                'name_en': skill.name_en,
                'name_jp': skill.name_jp,
                'description_en': skill.description_en,
                'description_jp': skill.description_jp,
                'position': skill.position,
                'cooldown': skill.cooldown,
                'level': skill.level,
                'upgrade': skill.upgrade,
                'icon_url': skill.icon_url
            }
            skills.append(skill_entry)
        
        save_json_file(self.SKILLS_JSON_FILE, skills)
        print(f"Appended {len(self.skills)} skills for servant {self.servant.external_id}")

    def _update_noble_phantasm_json(self):
        """Update or append noble phantasm data to noble_phantasms.json"""
        noble_phantasms = load_json_file(self.NOBLE_PHANTASMS_JSON_FILE)
        
        # Remove existing noble phantasm for this servant
        noble_phantasms = [np for np in noble_phantasms if np.get('servant_external_id') != self.servant.external_id]
        
        # Add new noble phantasm
        np_entry = {
            'servant_external_id': self.servant.external_id,
            'name_en': self.noble_phantasm.name_en,
            'name_jp': self.noble_phantasm.name_jp,
            'description_en': self.noble_phantasm.description_en,
            'description_jp': self.noble_phantasm.description_jp,
            'level': self.noble_phantasm.level,
            'upgrade': self.noble_phantasm.upgrade
        }
        noble_phantasms.append(np_entry)
        
        save_json_file(self.NOBLE_PHANTASMS_JSON_FILE, noble_phantasms)
        print(f"Updated noble phantasm for servant {self.servant.external_id}")

    def _update_noble_phantasm_traits_json(self):
        """Update or append noble phantasm traits data"""
        np_traits = load_json_file(self.NOBLE_PHANTASMS_TRAITS_JSON_FILE)
        
        existing_index = -1
        for i, np_trait in enumerate(np_traits):
            if np_trait.get('noble_phantasm_name') == self.noble_phantasm.name_en:
                existing_index = i
                break
        
        if existing_index >= 0:
            np_traits[existing_index]['trait_names'] = self.noble_phantasm.traits
            print(f"Updated traits for noble phantasm {self.noble_phantasm.name_en}")
        else:
            np_traits.append({
                'noble_phantasm_name': self.noble_phantasm.name_en,
                'trait_names': self.noble_phantasm.traits
            })
            print(f"Added new noble phantasm traits for {self.noble_phantasm.name_en}")
        
        save_json_file(self.NOBLE_PHANTASMS_TRAITS_JSON_FILE, np_traits)


if __name__ == "__main__":
    manager = FGOServantScrapper()
    manager.run_interactive_workflow()

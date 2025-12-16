import json
import os
from typing import List, Dict, Any
import re

# JSON file paths
JSON_FOLDER = 'jsons/'
SERVANTS_FILE = JSON_FOLDER + 'servants.json'
SERVANTS_TRAITS_FILE = JSON_FOLDER + 'servants_traits.json'
SKILLS_FILE = JSON_FOLDER + 'skills.json'
TRAITS_FILE = JSON_FOLDER + 'traits.json'
NOBLE_PHANTASMS_FILE = JSON_FOLDER + 'noble_phantasms.json'
NOBLE_PHANTASMS_TRAITS_FILE = JSON_FOLDER + 'noble_phantasms_traits.json'
DICTIONARY_FILE = JSON_FOLDER + 'dictionary.json'


def load_json_file(filename: str):
    """Load JSON file or return empty list if file doesn't exist"""
    if os.path.exists(filename):
        with open(filename, 'r', encoding='utf-8') as f:
            return json.load(f)
    else:
        print(f"File not found: {filename}")

    return None

def save_json_file(filename, data):
    """Save data to JSON file"""
    with open(filename, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=2)


def update_servant_json(servant_data: Dict[str, Any]):
    """Update or append servant data to servants.json"""
    servants = load_json_file(SERVANTS_FILE)
    
    # Check if servant already exists
    existing_index = -1
    for i, servant in enumerate(servants):
        if servant.get('external_id') == servant_data['external_id']:
            existing_index = i
            break
    
    if existing_index >= 0:
        # Update existing servant
        servants[existing_index].update(servant_data)
        print(f"Updated servant {servant_data['external_id']} in JSON")
    else:
        # Add new servant
        # Prepare servant data with all required fields
        servant_entry = {
            'external_id': servant_data['external_id'],
            'name_en': servant_data.get('name_en', ''),
            'name_jp': servant_data.get('name_jp', ''),
            'name_jp_furigana': None,
            'class': servant_data.get('class', ''),
            'rarity': servant_data.get('rarity', 0),
            'bond_level': 0,
            'bond_exp': 0,
            'bond_craft_essence': 1,
            'level': 1,
            'icon_url': servant_data.get('icon_url', ''),
            'portrait_url': servant_data.get('portrait_url', '')
        }
        
        servants.append(servant_entry)
        print(f"Added new servant {servant_data['external_id']} to JSON")
    
    save_json_file(SERVANTS_FILE, servants)

def update_servant_traits_json(servant_external_id: str, traits: List[str]):
    """Update or append servants traits data"""
    
    servants_traits = load_json_file(SERVANTS_TRAITS_FILE)

    # Check if servant already exists
    existing_index = -1
    for i, servants_trait in enumerate(servants_traits):
        if servants_trait.get('external_id') == servant_external_id:
            existing_index = i
            break
    
    # Prepare servant data with all required fields
    servants_traits_entry = {
        'servant_external_id': servant_external_id,
        'trait_names': traits
    }
    
    if existing_index >= 0:
        # Update existing servant
        servants_traits[existing_index].update(servants_traits_entry)
        print(f"Updated servant traits for {servant_external_id} in JSON")
    else:
        # Add new servant
        servants_traits.append(servants_traits_entry)
        print(f"Added new servant traits for {servant_external_id} to JSON")

    save_json_file(SERVANTS_TRAITS_FILE, servants_traits)

def update_skills_json(servant_external_id: int, active_skills: List[Dict], passive_skills: List[Dict]):
    """Update or append skills data to skills.json"""
    skills = load_json_file(SKILLS_FILE)
    
    # Remove existing skills for this servant
    skills = [skill for skill in skills if skill.get('servant_external_id') != servant_external_id]
    
    # Add active skills
    for i, skill in enumerate(active_skills):
        skill_entry = {
            'servant_external_id': servant_external_id,
            'name_en': skill.get('name', ''),
            'name_jp': '',
            'name_jp_furigana': None,
            'description_en': skill.get('desc', ''),
            'description_jp': '',
            'description_jp_furigana': None,
            'position': i % 3 + 1,
            'cooldown': int(skill.get('cooldown', 0)),
            'level': 1,
            'upgrade': 0,
            'icon_url': skill.get('img', '')
        }
        skills.append(skill_entry)
    
    # Add passive skills
    for i, skill in enumerate(passive_skills):
        skill_entry = {
            'servant_external_id': servant_external_id,
            'name_en': skill.get('name', ''),
            'name_jp': '',
            'name_jp_furigana': None,
            'description_en': skill.get('desc', ''),
            'description_jp': '',
            'description_jp_furigana': None,
            'position': 0,
            'cooldown': 0,
            'level': 0,
            'upgrade': 0,
            'icon_url': skill.get('img', '')
        }
        skills.append(skill_entry)
    
    save_json_file(SKILLS_FILE, skills)
    print(f"Updated {len(active_skills)} active and {len(passive_skills)} passive skills for servant {servant_external_id}")

def update_skills_by_id(servant_id: int, data: List[Dict]):
    """Update skills data ny the servant_id and position to skills.json"""
    skills = load_json_file(SKILLS_FILE)
    
    for new_skill_data in data:
        new_position = new_skill_data.get('position')
        for i, ex_skill in enumerate(skills):
            servant_external_id = ex_skill.get('servant_external_id')
            ex_position = ex_skill.get('position')

            if servant_external_id == servant_id and ex_position == new_position:
                skills[i].update(new_skill_data)
                
    save_json_file(SKILLS_FILE, skills)
    print(f"Updated skills for servant {servant_id}")

def update_passive_skills_by_id(servant_external_id: int, skills_jp: List[Dict[str, str]]):
    skills_json = load_json_file(SKILLS_FILE)

    for i, skill_en in enumerate(skills_json):
        if skill_en.get('servant_external_id') == servant_external_id and skill_en.get('position') == 0:
            skill_en_name = skill_en.get('name_en')
            skill_en_rank = skill_en_name.split(' ')[-1]
            skill_en_description = skill_en.get('description_en')
            skill_en_numbers = re.findall(r"[-+]?\d*\.\d+|\d+", skill_en_description)
            skill_en_numbers = [float(num) for num in skill_en_numbers].sort()
            
            for skill_jp in skills_jp.copy():
                skill_jp_name = skill_jp.get('name_jp')
                skill_jp_rank = skill_jp_name.split(' ')[-1]
                skill_jp_description = skill_jp.get('description_jp')
                skill_jp_numbers = re.findall(r"[-+]?\d*\.\d+|\d+", skill_jp_description)
                skill_jp_numbers = [float(num) for num in skill_jp_numbers].sort()

                if skill_en_rank == skill_jp_rank and skill_en_numbers == skill_jp_numbers:
                    skills_jp.remove(skill_jp)
                    print(f'Automatically matched {skill_en_name} - {skill_en_description}\nwith: {skill_jp_name} - {skill_jp_description}\n\n')
                    skills_json[i].update({
                        "name_jp": skill_jp_name,
                        "description_jp": skill_jp_description
                    })
                    break
            
            else:
                print(f'Manually match skill {skill_en_name} {skill_en_description}')
                for i, skill_jp in enumerate(skills_jp, start=1):
                    print(f"({i}) - {skill_jp.get('name_jp')} {skill_jp.get('description_jp')}") 

                print(f"\nChoose an option:")
                print(f"1-{len(skills_jp)}. Select the corresponding skill above")
                print(f"s. Skip this skill")
                print(f"q. Exit application")
                
                while True:
                    choice = input(f"\nEnter your choice (1-{len(skill_jp)}/s/q): ").strip().lower()
                    
                    if choice == 's':
                        print(f"Skipping {skill_jp.get('name_jp')}")
                        break

                    elif choice == 'q':
                        print(f"Exiting {skill_jp.get('name_jp')}")
                        exit()

                    elif choice.isdigit():
                        choice_num = int(choice)
                        if 1 <= choice_num <= len(skill_jp):
                            chosen_skill = skills_jp.pop(choice_num-1)
                            print(f"Matched {skill_en_name} - {skill_en_description}\nwith: {chosen_skill.get('name_jp')} - {chosen_skill.get('description_jp')}\n\n")
                            break

                    print("Invalid choice. Please try again.")

    save_json_file(SKILLS_FILE, skills_json)

def update_noble_phantasm_json(servant_external_id: int, noble_phantasm: Dict[str, Any]):
    """Update or append noble phantasm data to noble_phantasms.json"""
    noble_phantasms = load_json_file(NOBLE_PHANTASMS_FILE)
    
    # Remove existing noble phantasm for this servant
    noble_phantasms = [np for np in noble_phantasms if np.get('servant_external_id') != servant_external_id]
    
    # Add new noble phantasm
    np_entry = {
        'servant_external_id': servant_external_id,
        'name_en': noble_phantasm.get('name', ''),
        'name_jp': '',
        'name_jp_furigana': None,
        'description_en': noble_phantasm.get('desc', ''),
        'description_jp': '',
        'description_jp_furigana': None,
        'level': 1,
        'upgrade': 0
    }
    noble_phantasms.append(np_entry)
    
    save_json_file(NOBLE_PHANTASMS_FILE, noble_phantasms)
    print(f"Updated noble phantasm for servant {servant_external_id}")

def update_noble_phantasm_by_id(servant_id: int, data: List[Dict]):
    """Update np data by the servant_id"""
    nps = load_json_file(NOBLE_PHANTASMS_FILE)
    
    for i, ex_np in enumerate(nps):
        servant_external_id = ex_np.get('servant_external_id')

        if servant_external_id == servant_id:
            nps[i].update(data)

    save_json_file(NOBLE_PHANTASMS_FILE, nps)
    print(f"Updated noble phantasm for servant {servant_id}")

def update_noble_phantasm_traits_json(noble_phantasm_name: str, traits: List[str]):
    """Update or append noble phantasm traits data"""
    np_traits = load_json_file(NOBLE_PHANTASMS_TRAITS_FILE)
    
    # Check if noble phantasm already exists
    existing_index = -1
    for i, np_trait in enumerate(np_traits):
        if np_trait.get('noble_phantasm_name') == noble_phantasm_name:
            existing_index = i
            break
    
    if existing_index >= 0:
        # Update existing traits
        np_traits[existing_index]['trait_names'] = traits
        print(f"Updated traits for noble phantasm {noble_phantasm_name}")
    else:
        # Add new noble phantasm traits
        np_traits.append({
            'noble_phantasm_name': noble_phantasm_name,
            'trait_names': traits
        })
        print(f"Added new noble phantasm traits for {noble_phantasm_name}")
    
    save_json_file(NOBLE_PHANTASMS_TRAITS_FILE, np_traits)


def check_np_by_external_id(servant_external_id: int) -> int:
    np_json = load_json_file(NOBLE_PHANTASMS_FILE)

    existing_index = -1
    for i, np in enumerate(np_json):
        if np.get('servant_external_id') == servant_external_id and np.get('name_jp'):
            existing_index = 1
            break

    return existing_index

def check_skills_by_external_id(servant_external_id: int) -> int:
    skills_json = load_json_file(SKILLS_FILE)

    existing_index = -1
    skills_index_list = []
    for i, skill in enumerate(skills_json):
        if skill.get('servant_external_id') == servant_external_id and skill.get('name_jp'):
            existing_index = i
            skills_index_list.append(existing_index)

    if len(skills_index_list) < 3:
        return -1

    return 1


if __name__ == "__main__":
    files = [
        SERVANTS_FILE,
        SERVANTS_TRAITS_FILE,
        SKILLS_FILE,
        NOBLE_PHANTASMS_FILE,
        NOBLE_PHANTASMS_TRAITS_FILE,
        TRAITS_FILE
    ]

    for file_name in files:
        json_file = load_json_file(file_name)

        for entry in json_file:
            entry.pop('name_jp_furigana', None)
            entry.pop('description_jp_furigana', None)

        save_json_file(file_name, json_file)

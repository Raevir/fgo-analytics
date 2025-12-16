import json
import shutil
from difflib import get_close_matches
from pathlib import Path
from unittest import result

class StringResolver:
    TRAITS_TO_REMOVE = [
        "Artoria Caster",
        "Seven Knights",
        "Weak to Enuma Elish",
        "Goddess",
        "Divine Spirit",
        "Immune to Pigify"
    ]

    TRAITS_TO_MODIFY = {
        "Round Table Knight": "Knight of the Round Table",
        "Summer": "Summer Mode",
        "Unknown": "Unknown Gender"
    }

    def __init__(self, json_file_path):
        self.json_file_path = json_file_path
        self.load_json_data()
    
    def load_json_data(self):
        """Load JSON data and extract existing names"""
        with open(self.json_file_path, 'r', encoding='utf-8') as f:
            self.json_data = json.load(f)
        self.existing_names = {item.get('name_en', '').strip() for item in self.json_data 
                              if item.get('name_en') and item.get('name_en').strip()}
    
    def resolve_strings(self, string_list, auto_append_new=False, similarity_threshold=0.7):
        """
        Resolve missing strings with configurable behavior
        Returns initial resolution results
        """

        processed_list = self._process_trait_list(string_list)
        self.original_list = processed_list.copy()
        
        results = {
            'to_append': [],
            'to_change': {},
            'unchanged': [],
            'needs_review': []
        }
        
        for string in processed_list:
            cleaned_string = string.strip()
            if not cleaned_string:
                continue

            if cleaned_string in self.existing_names:
                results['unchanged'].append(cleaned_string)
                continue
            
            similar_names = get_close_matches(cleaned_string, self.existing_names, n=3, cutoff=0.5)
            best_match = similar_names[0] if similar_names else None
            similarity_score = self.calculate_similarity(cleaned_string, best_match) if best_match else 0
            
            if similar_names and similarity_score >= similarity_threshold:
                results['to_change'][cleaned_string] = best_match
            elif auto_append_new:
                results['to_append'].append(cleaned_string)
            else:
                results['needs_review'].append({
                    'string': cleaned_string,
                    'similar_matches': similar_names,
                    'similarity_score': similarity_score
                })

        return results
    
    def apply_changes(self, results):
        """
        Interactive approval process for changes
        Returns updated string list with approved changes
        """
        approved_append = []
        approved_changes = {}
        custom_changes = {}
        
        # print("\n" + "="*60)
        # print("INTERACTIVE APPROVAL PROCESS")
        # print("="*60)
        
        if results['to_append']:
            print(f"\n--- ITEMS TO APPEND TO JSON ({len(results['to_append'])}) ---")
            for item in results['to_append']:
                response = self.get_user_decision(
                    f"Append '{item}' to JSON?", 
                    ["approve", "reject", "update"]
                )
                
                if response == "approve":
                    approved_append.append(item)
                    print(f"✓ Approved append: '{item}'")
                elif response == "update":
                    new_name = input(f"Enter new name for '{item}': ").strip()
                    if new_name and new_name != item:
                        custom_changes[item] = new_name
                        print(f"✓ Custom change: '{item}' → '{new_name}'")
                    else:
                        print(f"✗ Rejected: '{item}'")
                else:
                    print(f"✗ Rejected: '{item}'")
        
        if results['to_change']:
            print(f"\n--- STRING CHANGES ({len(results['to_change'])}) ---")
            for original, suggested in results['to_change'].items():
                response = self.get_user_decision(
                    f"Change '{original}' → '{suggested}'?", 
                    ["approve", "reject", "update"]
                )
                
                if response == "approve":
                    approved_changes[original] = suggested
                    print(f"✓ Approved change: '{original}' → '{suggested}'")
                elif response == "update":
                    new_name = input(f"Enter new name for '{original}': ").strip()
                    if new_name and new_name != original:
                        custom_changes[original] = new_name
                        print(f"✓ Custom change: '{original}' → '{new_name}'")
                    else:
                        print(f"✗ Rejected: '{original}'")
                else:
                    print(f"✗ Rejected: '{original}'")
        
        if results['needs_review']:
            print(f"\n--- ITEMS NEEDING REVIEW ({len(results['needs_review'])}) ---")
            for item_data in results['needs_review']:
                original = item_data['string']
                similar = item_data['similar_matches']
                
                if similar:
                    print(f"\n'{original}' - Similar matches: {similar}")
                else:
                    print(f"\n'{original}' - No similar matches found")
                
                response = self.get_user_decision(
                    f"""
                    Choose action:\n
                      (1) Append '{original}' to .json file
                      (2) Change '{original}' with similar form .json file 
                      (3) Update '{original}' with new value
                      (4) Keep '{original}'
                    """, 
                    ["1", "2", "3", "4"]
                )
                
                if response == "1":
                    approved_append.append(original)
                    print(f"✓ Will append: '{original}'")
                elif response == "2" and similar:
                    print("Similar matches:")
                    for i, match in enumerate(similar, 1):
                        print(f"  {i}. {match}")
                    choice = input(f"Select match (1-{len(similar)}): ").strip()
                    if choice.isdigit() and 1 <= int(choice) <= len(similar):
                        selected = similar[int(choice) - 1]
                        approved_changes[original] = selected
                        print(f"✓ Will change: '{original}' → '{selected}'")
                    else:
                        print(f"✗ No change for: '{original}'")
                elif response == "3":
                    new_name = input(f"Enter new name for '{original}': ").strip()
                    if new_name and new_name != original:
                        custom_changes[original] = new_name
                        print(f"✓ Custom change: '{original}' → '{new_name}'")
                    else:
                        print(f"✗ No change for: '{original}'")
                else:
                    print(f"✗ No action for: '{original}'")
        
        self._update_json(approved_append, approved_changes, custom_changes)
        
        updated_list = self._generate_updated_list(approved_changes, custom_changes)
        
        # self._print_summary(approved_append, approved_changes, custom_changes, updated_list)
        
        return updated_list
    
    def get_user_decision(self, prompt, options):
        """Get user decision with validation"""
        options_str = "/".join(options)
        while True:
            response = input(f"{prompt} [{options_str}]: ").strip().lower()
            if response in options:
                return response
            print(f"Invalid choice. Please choose from: {options_str}")
    
    def _update_json(self, approved_append, approved_changes, custom_changes):
        """Update JSON file with approved changes"""
        for new_name in approved_append:
            self.json_data.append({'name_en': new_name})
            self.existing_names.add(new_name)
        
        for original, new_name in custom_changes.items():
            if new_name not in self.existing_names and new_name not in approved_append:
                self.json_data.append({'name_en': new_name})
                self.existing_names.add(new_name)
        
        with open(self.json_file_path, 'w', encoding='utf-8') as f:
            json.dump(self.json_data, f, indent=2, ensure_ascii=False)

        # print(f"\n✓ JSON updated with {len(approved_append)} new items")

    def _generate_updated_list(self, approved_changes, custom_changes):
        """Generate updated string list with all changes applied"""
        updated_list = self.original_list.copy()
        
        # Apply approved changes
        for i, item in enumerate(updated_list):
            cleaned_item = item.strip()
            if cleaned_item in approved_changes:
                updated_list[i] = approved_changes[cleaned_item]
            elif cleaned_item in custom_changes:
                updated_list[i] = custom_changes[cleaned_item]
        
        return updated_list

    def _process_trait_list(self, trait_list: list[str]) -> list[str]:
        """
        Process a list of traits by removing unwanted traits and modifying others.
        
        Args:
            trait_list: List of trait strings to process
            
        Returns:
            Processed list with unwanted traits removed and others modified
        """
        processed_traits = []
        
        for trait in trait_list:
            if not trait or not trait.strip():
                continue
                
            cleaned_trait = trait.strip()
            
            if cleaned_trait in self.TRAITS_TO_REMOVE:
                continue
            
            if cleaned_trait in self.TRAITS_TO_MODIFY:
                processed_trait = self.TRAITS_TO_MODIFY[cleaned_trait]
            else:
                processed_trait = cleaned_trait
            
            if processed_trait not in processed_traits:
                processed_traits.append(processed_trait)
        
        return processed_traits

    def _print_summary(self, approved_append, approved_changes, custom_changes, updated_list):
        """Print summary of all changes"""
        print("\n" + "="*60)
        print("CHANGE SUMMARY")
        print("="*60)
        
        print(f"\nJSON Additions ({len(approved_append)}):")
        for item in approved_append:
            print(f"  + '{item}'")
        
        print(f"\nString Changes ({len(approved_changes) + len(custom_changes)}):")
        for original, new in approved_changes.items():
            print(f"  → '{original}' → '{new}'")
        for original, new in custom_changes.items():
            print(f"  → '{original}' → '{new}' (custom)")
        
        print(f"\nOriginal list: {self.original_list}")
        print(f"Updated list:  {updated_list}")
        
        print(f"\n✓ Process completed!")
        print(f"  - Added {len(approved_append)} items to JSON")
        print(f"  - Made {len(approved_changes) + len(custom_changes)} string changes")
        print(f"  - Returned updated list with {len(updated_list)} items")
    
    def calculate_similarity(self, str1, str2):
        """Calculate similarity between two strings (0-1)"""
        if not str1 or not str2:
            return 0
        str1, str2 = str1.lower(), str2.lower()
        matches = sum(1 for a, b in zip(str1, str2) if a == b)
        return matches / max(len(str1), len(str2))